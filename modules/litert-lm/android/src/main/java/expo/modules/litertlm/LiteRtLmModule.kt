package expo.modules.litertlm

import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.SamplerConfig
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * On-device LiteRT-LM Expo Module (Android).
 * Runs all Engine/Conversation work on a dedicated single-thread executor so
 * the UI thread is never blocked and native pointers are never accessed concurrently.
 */
class LiteRtLmModule : Module() {
  private val executor: ExecutorService = Executors.newSingleThreadExecutor()

  @Volatile
  private var engine: Engine? = null

  @Volatile
  private var activeBackend: String = "NONE"

  @Volatile
  private var loadedPath: String? = null

  private fun normalizePath(raw: String): String {
    return if (raw.startsWith("file://")) raw.removePrefix("file://") else raw
  }

  private fun stripJsonFences(raw: String): String {
    var s = raw.trim()
    if (s.startsWith("```")) {
      s = s.removePrefix("```json").removePrefix("```JSON").removePrefix("```").trim()
      if (s.endsWith("```")) {
        s = s.removeSuffix("```").trim()
      }
    }
    val objStart = s.indexOf('{')
    val objEnd = s.lastIndexOf('}')
    if (objStart >= 0 && objEnd > objStart) {
      return s.substring(objStart, objEnd + 1)
    }
    return s
  }

  private fun closeEngineLocked() {
    try {
      engine?.close()
    } catch (_: Throwable) {
      // Safe close
    } finally {
      engine = null
      activeBackend = "NONE"
      loadedPath = null
    }
  }

  override fun definition() = ModuleDefinition {
    Name("LiteRtLm")

    Function("getStatus") {
      mapOf(
        "loaded" to (engine != null),
        "backend" to activeBackend,
        "modelPath" to (loadedPath ?: "")
      )
    }

    AsyncFunction("loadModel") { rawPath: String, preferGpu: Boolean, promise: Promise ->
      executor.execute {
        val startedAt = System.currentTimeMillis()
        try {
          val cleanPath = normalizePath(rawPath)
          val modelFile = File(cleanPath)
          if (!modelFile.exists() || modelFile.length() <= 0L) {
            promise.reject("MODEL_NOT_FOUND", "Model file not found at $cleanPath", null)
            return@execute
          }

          closeEngineLocked()

          val cacheDir = appContext.cacheDirectory?.absolutePath
            ?: modelFile.parentFile?.absolutePath
            ?: ""

          var chosenBackend = "CPU"
          var initialized: Engine? = null
          var gpuError: Throwable? = null

          if (preferGpu) {
            try {
              val gpuConfig = EngineConfig(
                modelPath = modelFile.absolutePath,
                backend = Backend.GPU(),
                visionBackend = Backend.GPU(),
                maxNumTokens = 2048,
                cacheDir = cacheDir
              )
              val candidate = Engine(gpuConfig)
              candidate.initialize()
              initialized = candidate
              chosenBackend = "GPU"
            } catch (err: Throwable) {
              gpuError = err
              initialized = null
            }
          }

          if (initialized == null) {
            val cpuConfig = EngineConfig(
              modelPath = modelFile.absolutePath,
              backend = Backend.CPU(),
              visionBackend = Backend.CPU(),
              maxNumTokens = 2048,
              cacheDir = cacheDir
            )
            val cpuEngine = Engine(cpuConfig)
            cpuEngine.initialize()
            initialized = cpuEngine
            chosenBackend = "CPU"
          }

          engine = initialized
          activeBackend = chosenBackend
          loadedPath = modelFile.absolutePath

          val elapsed = System.currentTimeMillis() - startedAt
          promise.resolve(
            mapOf(
              "ok" to true,
              "backend" to chosenBackend,
              "loadMs" to elapsed,
              "fallbackReason" to (gpuError?.message ?: "")
            )
          )
        } catch (err: Throwable) {
          closeEngineLocked()
          promise.reject("LOAD_FAILED", err.message ?: "Could not load LiteRT-LM model", err)
        }
      }
    }

    AsyncFunction("generate") { options: Map<String, Any?>, promise: Promise ->
      executor.execute {
        val currentEngine = engine
        if (currentEngine == null) {
          promise.reject("MODEL_NOT_LOADED", "Call loadModel() before generate()", null)
          return@execute
        }

        val prompt = (options["prompt"] as? String)?.trim().orEmpty()
        if (prompt.isEmpty()) {
          promise.reject("EMPTY_PROMPT", "Prompt must not be empty", null)
          return@execute
        }

        val imagePathRaw = (options["imagePath"] as? String)?.trim().orEmpty()
        val maxTokens = ((options["maxTokens"] as? Number)?.toInt() ?: 1024).coerceIn(64, 2048)
        val startedAt = System.currentTimeMillis()

        try {
          val convoConfig = ConversationConfig(
            samplerConfig = SamplerConfig(
              topK = 20,
              topP = 0.9,
              temperature = 0.2
            )
          )

          val rawResponseText = currentEngine.createConversation(convoConfig).use { conversation ->
            val contents = if (imagePathRaw.isNotEmpty()) {
              val cleanImg = normalizePath(imagePathRaw)
              val imgFile = File(cleanImg)
              if (!imgFile.exists() || imgFile.length() <= 0L) {
                throw IllegalArgumentException("Image file not found: $cleanImg")
              }
              Contents.of(
                Content.ImageFile(imgFile.absolutePath),
                Content.Text("$prompt\n\n(Target max tokens: $maxTokens. Respond with STRICT JSON only.)")
              )
            } else {
              Contents.of(
                Content.Text("$prompt\n\n(Target max tokens: $maxTokens. Respond with STRICT JSON only.)")
              )
            }

            conversation.sendMessage(contents).toString()
          }

          val cleanedJson = stripJsonFences(rawResponseText)
          val elapsed = System.currentTimeMillis() - startedAt
          promise.resolve(
            mapOf(
              "ok" to true,
              "text" to cleanedJson,
              "backend" to activeBackend,
              "elapsedMs" to elapsed
            )
          )
        } catch (err: Throwable) {
          promise.reject("GENERATE_FAILED", err.message ?: "LiteRT-LM generation failed", err)
        }
      }
    }

    AsyncFunction("unload") { promise: Promise ->
      executor.execute {
        closeEngineLocked()
        promise.resolve(mapOf("ok" to true, "backend" to "NONE"))
      }
    }

    OnDestroy {
      try {
        executor.execute { closeEngineLocked() }
      } finally {
        executor.shutdown()
      }
    }
  }
}
