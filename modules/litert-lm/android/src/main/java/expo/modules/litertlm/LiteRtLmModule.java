package expo.modules.litertlm;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableMap;

import java.io.Closeable;
import java.io.File;
import java.lang.reflect.Array;
import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Pure Java React Native module for on-device LiteRT-LM inference (Android).
 * Runs all Engine/Conversation work on a dedicated single-thread ExecutorService
 * so the UI thread never blocks and native handles are never accessed concurrently.
 */
public class LiteRtLmModule extends ReactContextBaseJavaModule {
  private static final String MODULE_NAME = "LiteRtLm";
  private static final String PKG = "com.google.ai.edge.litertlm";

  private final ExecutorService executor = Executors.newSingleThreadExecutor();
  private volatile Object engine = null;
  private volatile String activeBackend = "NONE";
  private volatile String loadedPath = "";

  public LiteRtLmModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @NonNull
  @Override
  public String getName() {
    return MODULE_NAME;
  }

  private static String normalizePath(@Nullable String raw) {
    if (raw == null) return "";
    String trimmed = raw.trim();
    if (trimmed.startsWith("file://")) {
      return trimmed.substring("file://".length());
    }
    return trimmed;
  }

  private static String stripJsonFences(@Nullable String raw) {
    if (raw == null) return "";
    String s = raw.trim();
    if (s.startsWith("```")) {
      if (s.startsWith("```json")) {
        s = s.substring(7).trim();
      } else if (s.startsWith("```JSON")) {
        s = s.substring(7).trim();
      } else {
        s = s.substring(3).trim();
      }
      if (s.endsWith("```")) {
        s = s.substring(0, s.length() - 3).trim();
      }
    }
    int objStart = s.indexOf('{');
    int objEnd = s.lastIndexOf('}');
    if (objStart >= 0 && objEnd > objStart) {
      return s.substring(objStart, objEnd + 1);
    }
    return s;
  }

  private void closeEngineLocked() {
    Object current = engine;
    try {
      if (current instanceof AutoCloseable) {
        ((AutoCloseable) current).close();
      } else if (current instanceof Closeable) {
        ((Closeable) current).close();
      } else if (current != null) {
        Method closeMethod = current.getClass().getMethod("close");
        closeMethod.invoke(current);
      }
    } catch (Throwable ignored) {
      // Safe close
    } finally {
      engine = null;
      activeBackend = "NONE";
      loadedPath = "";
    }
  }

  private static Object createBackend(boolean gpu) throws Exception {
    String clsName = PKG + (gpu ? ".Backend$GPU" : ".Backend$CPU");
    Class<?> cls = Class.forName(clsName);
    try {
      return cls.getDeclaredConstructor().newInstance();
    } catch (NoSuchMethodException e) {
      return cls.getField("INSTANCE").get(null);
    }
  }

  private static Object createEngineConfig(
      String modelPath,
      Object backend,
      Object visionBackend,
      int maxNumTokens,
      String cacheDir
  ) throws Exception {
    Class<?> cfgClass = Class.forName(PKG + ".EngineConfig");
    Class<?> backendBase = Class.forName(PKG + ".Backend");

    // Pick the broadest public constructor (Kotlin data class primary constructor)
    Constructor<?> best = null;
    for (Constructor<?> ctor : cfgClass.getConstructors()) {
      Class<?>[] types = ctor.getParameterTypes();
      if (types.length > 0 && types[0] == String.class) {
        if (best == null || types.length > best.getParameterTypes().length) {
          best = ctor;
        }
      }
    }
    if (best == null) {
      throw new IllegalStateException("No compatible EngineConfig constructor found");
    }

    Class<?>[] types = best.getParameterTypes();
    Object[] args = new Object[types.length];
    int backendIdx = 0;
    int stringIdx = 0;
    int intIdx = 0;

    for (int i = 0; i < types.length; i++) {
      Class<?> t = types[i];
      if (t == String.class) {
        if (stringIdx == 0) {
          args[i] = modelPath;
        } else if (stringIdx == 1) {
          args[i] = (cacheDir != null && !cacheDir.isEmpty()) ? cacheDir : null;
        } else {
          args[i] = null;
        }
        stringIdx++;
      } else if (backendBase.isAssignableFrom(t)) {
        if (backendIdx == 0) {
          args[i] = backend;
        } else if (backendIdx == 1) {
          args[i] = visionBackend;
        } else {
          args[i] = null;
        }
        backendIdx++;
      } else if (t == Integer.class || t == int.class) {
        if (intIdx == 0) {
          args[i] = maxNumTokens;
        } else {
          args[i] = (t == int.class) ? 0 : null;
        }
        intIdx++;
      } else if (t == Boolean.class || t == boolean.class) {
        args[i] = (t == boolean.class) ? Boolean.FALSE : null;
      } else {
        args[i] = null;
      }
    }

    return best.newInstance(args);
  }

  private static Object createEngine(Object engineConfig) throws Exception {
    Class<?> engineClass = Class.forName(PKG + ".Engine");
    Class<?> cfgClass = Class.forName(PKG + ".EngineConfig");
    Constructor<?> ctor = engineClass.getConstructor(cfgClass);
    Object instance = ctor.newInstance(engineConfig);
    Method initMethod = engineClass.getMethod("initialize");
    initMethod.invoke(instance);
    return instance;
  }

  private static Object createConversation(Object currentEngine) throws Exception {
    // Prefer zero-arg createConversation() if available; else construct ConversationConfig
    try {
      Method noArg = currentEngine.getClass().getMethod("createConversation");
      return noArg.invoke(currentEngine);
    } catch (NoSuchMethodException ignored) {
      Class<?> convoCfgClass = Class.forName(PKG + ".ConversationConfig");
      Constructor<?> best = null;
      for (Constructor<?> ctor : convoCfgClass.getConstructors()) {
        if (best == null || ctor.getParameterTypes().length < best.getParameterTypes().length) {
          best = ctor;
        }
      }
      if (best == null) {
        throw new IllegalStateException("No compatible ConversationConfig constructor found");
      }
      Class<?>[] types = best.getParameterTypes();
      Object[] args = new Object[types.length];
      for (int i = 0; i < types.length; i++) {
        Class<?> t = types[i];
        if (t == boolean.class) args[i] = false;
        else if (t == int.class) args[i] = 0;
        else if (t == double.class) args[i] = 0.0;
        else if (t == float.class) args[i] = 0f;
        else args[i] = null;
      }
      Object convoCfg = best.newInstance(args);
      Method createMethod = currentEngine.getClass().getMethod("createConversation", convoCfgClass);
      return createMethod.invoke(currentEngine, convoCfg);
    }
  }

  private static Object buildContents(String promptText, String imagePath) throws Exception {
    Class<?> contentBase = Class.forName(PKG + ".Content");
    Class<?> textClass = Class.forName(PKG + ".Content$Text");
    Object textPart = textClass.getConstructor(String.class).newInstance(promptText);

    List<Object> parts = new ArrayList<>();
    if (imagePath != null && !imagePath.isEmpty()) {
      File imgFile = new File(imagePath);
      if (!imgFile.exists() || imgFile.length() <= 0L) {
        throw new IllegalArgumentException("Image file not found: " + imagePath);
      }
      Class<?> imgClass = Class.forName(PKG + ".Content$ImageFile");
      Object imgPart = imgClass.getConstructor(String.class).newInstance(imgFile.getAbsolutePath());
      parts.add(imgPart);
    }
    parts.add(textPart);

    Class<?> contentsClass = Class.forName(PKG + ".Contents");
    Class<?> companionClass = Class.forName(PKG + ".Contents$Companion");
    Object companion = contentsClass.getField("Companion").get(null);

    Object arrayArg = Array.newInstance(contentBase, parts.size());
    for (int i = 0; i < parts.size(); i++) {
      Array.set(arrayArg, i, parts.get(i));
    }

    try {
      Method ofMethod = companionClass.getMethod("of", arrayArg.getClass());
      return ofMethod.invoke(companion, arrayArg);
    } catch (NoSuchMethodException e) {
      Method ofList = companionClass.getMethod("of", List.class);
      return ofList.invoke(companion, parts);
    }
  }

  @ReactMethod(isBlockingSynchronousMethod = true)
  public WritableMap getStatus() {
    WritableMap map = Arguments.createMap();
    map.putBoolean("loaded", engine != null);
    map.putString("backend", activeBackend);
    map.putString("modelPath", loadedPath != null ? loadedPath : "");
    return map;
  }

  @ReactMethod
  public void loadModel(final String rawPath, final boolean preferGpu, final Promise promise) {
    executor.execute(() -> {
      long startedAt = System.currentTimeMillis();
      try {
        String cleanPath = normalizePath(rawPath);
        File modelFile = new File(cleanPath);
        if (!modelFile.exists() || modelFile.length() <= 0L) {
          promise.reject("MODEL_NOT_FOUND", "Model file not found at " + cleanPath);
          return;
        }

        closeEngineLocked();

        File appCache = getReactApplicationContext().getCacheDir();
        String cacheDir = appCache != null
            ? appCache.getAbsolutePath()
            : (modelFile.getParentFile() != null ? modelFile.getParentFile().getAbsolutePath() : "");

        String chosenBackend = "CPU";
        Object initialized = null;
        Throwable gpuError = null;

        if (preferGpu) {
          try {
            Object gpuBackend = createBackend(true);
            Object gpuCfg = createEngineConfig(
                modelFile.getAbsolutePath(),
                gpuBackend,
                gpuBackend,
                2048,
                cacheDir
            );
            initialized = createEngine(gpuCfg);
            chosenBackend = "GPU";
          } catch (Throwable err) {
            gpuError = err;
            initialized = null;
          }
        }

        if (initialized == null) {
          Object cpuBackend = createBackend(false);
          Object cpuCfg = createEngineConfig(
              modelFile.getAbsolutePath(),
              cpuBackend,
              cpuBackend,
              2048,
              cacheDir
          );
          initialized = createEngine(cpuCfg);
          chosenBackend = "CPU";
        }

        engine = initialized;
        activeBackend = chosenBackend;
        loadedPath = modelFile.getAbsolutePath();

        long elapsed = System.currentTimeMillis() - startedAt;
        WritableMap result = Arguments.createMap();
        result.putBoolean("ok", true);
        result.putString("backend", chosenBackend);
        result.putDouble("loadMs", (double) elapsed);
        result.putString("fallbackReason", gpuError != null && gpuError.getMessage() != null ? gpuError.getMessage() : "");
        promise.resolve(result);
      } catch (Throwable err) {
        closeEngineLocked();
        String msg = err.getCause() != null && err.getCause().getMessage() != null
            ? err.getCause().getMessage()
            : (err.getMessage() != null ? err.getMessage() : "Could not load LiteRT-LM model");
        promise.reject("LOAD_FAILED", msg, err);
      }
    });
  }

  @ReactMethod
  public void generate(final ReadableMap options, final Promise promise) {
    executor.execute(() -> {
      Object currentEngine = engine;
      if (currentEngine == null) {
        promise.reject("MODEL_NOT_LOADED", "Call loadModel() before generate()");
        return;
      }

      String prompt = options != null && options.hasKey("prompt") && !options.isNull("prompt")
          ? options.getString("prompt").trim()
          : "";
      if (prompt.isEmpty()) {
        promise.reject("EMPTY_PROMPT", "Prompt must not be empty");
        return;
      }

      String imagePathRaw = options.hasKey("imagePath") && !options.isNull("imagePath")
          ? normalizePath(options.getString("imagePath"))
          : "";
      int rawMaxTokens = options.hasKey("maxTokens") && !options.isNull("maxTokens")
          ? options.getInt("maxTokens")
          : 1024;
      int maxTokens = Math.max(64, Math.min(2048, rawMaxTokens));
      long startedAt = System.currentTimeMillis();

      Object conversation = null;
      try {
        conversation = createConversation(currentEngine);
        String fullPrompt = prompt + "\n\n(Target max tokens: " + maxTokens + ". Respond with STRICT JSON only.)";
        Object contents = buildContents(fullPrompt, imagePathRaw);
        Class<?> contentsClass = Class.forName(PKG + ".Contents");
        Method sendMethod = conversation.getClass().getMethod("sendMessage", contentsClass);
        Object responseObj = sendMethod.invoke(conversation, contents);
        String rawResponse = responseObj != null ? responseObj.toString() : "";

        String cleanedJson = stripJsonFences(rawResponse);
        long elapsed = System.currentTimeMillis() - startedAt;

        WritableMap result = Arguments.createMap();
        result.putBoolean("ok", true);
        result.putString("text", cleanedJson);
        result.putString("backend", activeBackend);
        result.putDouble("elapsedMs", (double) elapsed);
        promise.resolve(result);
      } catch (Throwable err) {
        String msg = err.getCause() != null && err.getCause().getMessage() != null
            ? err.getCause().getMessage()
            : (err.getMessage() != null ? err.getMessage() : "LiteRT-LM generation failed");
        promise.reject("GENERATE_FAILED", msg, err);
      } finally {
        if (conversation instanceof AutoCloseable) {
          try {
            ((AutoCloseable) conversation).close();
          } catch (Throwable ignored) {
            // Safe close
          }
        }
      }
    });
  }

  @ReactMethod
  public void unload(final Promise promise) {
    executor.execute(() -> {
      closeEngineLocked();
      WritableMap result = Arguments.createMap();
      result.putBoolean("ok", true);
      result.putString("backend", "NONE");
      promise.resolve(result);
    });
  }

  @Override
  public void invalidate() {
    super.invalidate();
    try {
      executor.execute(this::closeEngineLocked);
    } finally {
      executor.shutdown();
    }
  }
}
