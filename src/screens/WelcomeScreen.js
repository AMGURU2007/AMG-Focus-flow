import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import AppLogoIcon from '../components/AppLogoIcon';
import NeuCard from '../components/NeuCard';
import { getContrastTextColor } from '../theme/tokens';

const TICKER_PHRASES = [
  'Focus Deeper.',
  'Build Consistently.',
  'Own Your Time.',
];

function SpringActionButton({ label, showArrow = false, accentColor, onPress, style }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const textColor = getContrastTextColor(accentColor);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.965,
      useNativeDriver: true,
      speed: 28,
      bounciness: 6,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 22,
      bounciness: 8,
    }).start();
  };

  return (
    <Animated.View style={[{ width: '100%', transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.actionBtn,
          {
            backgroundColor: accentColor,
            shadowColor: accentColor,
          },
        ]}
      >
        <Text style={[styles.actionBtnText, { color: textColor }]}>{label}</Text>
        {showArrow ? <Ionicons name="arrow-forward" size={18} color={textColor} /> : null}
      </Pressable>
    </Animated.View>
  );
}

export default function WelcomeScreen({ theme, onContinue }) {
  const [step, setStep] = useState('splash'); // 'splash' | 'greeting'
  const [phraseIdx, setPhraseIdx] = useState(0);

  const primaryAccent = theme?.accent || '#FF5A36';

  // Staggered reveal values (logo, eyebrow/title, ticker/message, divider, signature, button)
  const animLogo = useRef(new Animated.Value(0)).current;
  const animTitle = useRef(new Animated.Value(0)).current;
  const animTicker = useRef(new Animated.Value(0)).current;
  const animBody = useRef(new Animated.Value(0)).current;
  const animDivider = useRef(new Animated.Value(0)).current;
  const animSignature = useRef(new Animated.Value(0)).current;
  const animButton = useRef(new Animated.Value(0)).current;

  // Kinetic ticker transition
  const tickerSlide = useRef(new Animated.Value(0)).current;
  const tickerOpacity = useRef(new Animated.Value(1)).current;

  // Screen swap fade
  const stepFade = useRef(new Animated.Value(1)).current;

  const runStaggerReveal = (isGreeting) => {
    animLogo.setValue(0);
    animTitle.setValue(0);
    animTicker.setValue(0);
    animBody.setValue(0);
    animDivider.setValue(0);
    animSignature.setValue(0);
    animButton.setValue(0);

    const makeFadeUp = (val, dur = 420) =>
      Animated.timing(val, {
        toValue: 1,
        duration: dur,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });

    const seq = isGreeting
      ? [
          makeFadeUp(animLogo, 380),
          makeFadeUp(animTitle, 420),
          makeFadeUp(animTicker, 380),
          makeFadeUp(animBody, 440),
          Animated.timing(animDivider, {
            toValue: 1,
            duration: 500,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          makeFadeUp(animSignature, 420),
          makeFadeUp(animButton, 380),
        ]
      : [
          makeFadeUp(animLogo, 440),
          makeFadeUp(animTitle, 440),
          makeFadeUp(animTicker, 420),
          makeFadeUp(animBody, 420),
          makeFadeUp(animButton, 400),
        ];

    Animated.stagger(95, seq).start();
  };

  useEffect(() => {
    runStaggerReveal(step === 'greeting');
  }, [step]);

  // Kinetic vertical slide-and-fade keyword ticker
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.parallel([
        Animated.timing(tickerOpacity, {
          toValue: 0,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(tickerSlide, {
          toValue: -10,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        setPhraseIdx((idx) => (idx + 1) % TICKER_PHRASES.length);
        tickerSlide.setValue(12);
        Animated.parallel([
          Animated.timing(tickerOpacity, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(tickerSlide, {
            toValue: 0,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start();
      });
    }, 2400);

    return () => clearInterval(interval);
  }, [tickerOpacity, tickerSlide]);

  const goToGreeting = () => {
    Animated.timing(stepFade, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setStep('greeting');
      Animated.timing(stepFade, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  };

  const revealStyle = (val, distance = 18) => ({
    opacity: val,
    transform: [
      {
        translateY: val.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />
      <View style={styles.container}>
        <Animated.View style={[styles.content, { opacity: stepFade }]}>
          {step === 'splash' ? (
            <View style={styles.splashInner}>
              <Animated.View style={[styles.logoWrap, revealStyle(animLogo, 22)]}>
                <AppLogoIcon size={126} theme={theme} forceOriginalColors />
              </Animated.View>

              <Animated.View style={[styles.centerBlock, revealStyle(animTitle, 16)]}>
                <Text style={[styles.brandEyebrow, { color: primaryAccent }]}>
                  BY AMG TECH
                </Text>
                <Text style={[styles.appTitle, { color: theme.text }]}>
                  AMG Focus Flow
                </Text>
              </Animated.View>

              <Animated.View style={[styles.tickerSlot, revealStyle(animTicker, 12)]}>
                <Animated.Text
                  style={[
                    styles.tickerText,
                    {
                      color: primaryAccent,
                      opacity: tickerOpacity,
                      transform: [{ translateY: tickerSlide }],
                    },
                  ]}
                >
                  {TICKER_PHRASES[phraseIdx]}
                </Animated.Text>
              </Animated.View>

              <Animated.View style={[styles.centerBlock, revealStyle(animBody, 14)]}>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  Offline-first focus timer, smart pre-alerts, regional calendar &amp; voice notebook — built for peak clarity.
                </Text>
              </Animated.View>

              <Animated.View style={[styles.bottomAction, revealStyle(animButton, 16)]}>
                <SpringActionButton
                  label="Get Started"
                  accentColor={primaryAccent}
                  onPress={goToGreeting}
                />
              </Animated.View>
            </View>
          ) : (
            <NeuCard
              theme={theme}
              radius={28}
              padding={26}
              elevated
              style={styles.greetingCard}
            >
              <Animated.View style={[styles.greetingIconWrap, revealStyle(animLogo, 18)]}>
                <AppLogoIcon size={68} theme={theme} forceOriginalColors />
              </Animated.View>

              <Animated.View style={[styles.centerBlock, revealStyle(animTitle, 14)]}>
                <Text style={[styles.greetingTitle, { color: theme.text }]}>
                  Welcome to AMG Focus Flow
                </Text>
                <Text style={[styles.greetingByline, { color: primaryAccent }]}>
                  by AMG Tech
                </Text>
              </Animated.View>

              <Animated.View style={[styles.tickerSlotCompact, revealStyle(animTicker, 10)]}>
                <Animated.Text
                  style={[
                    styles.tickerTextCompact,
                    {
                      color: primaryAccent,
                      opacity: tickerOpacity,
                      transform: [{ translateY: tickerSlide }],
                    },
                  ]}
                >
                  {TICKER_PHRASES[phraseIdx]}
                </Animated.Text>
              </Animated.View>

              <Animated.View style={[styles.centerBlock, revealStyle(animBody, 14)]}>
                <Text style={[styles.greetingMessage, { color: theme.textMuted }]}>
                  Thank you for downloading our app. Your focus and success journey starts right here. Wishing you the very best!
                </Text>
              </Animated.View>

              <Animated.View
                style={[
                  styles.divider,
                  {
                    backgroundColor: primaryAccent,
                    opacity: animDivider,
                    transform: [
                      {
                        scaleX: animDivider.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 1],
                        }),
                      },
                    ],
                  },
                ]}
              />

              <Animated.View style={[styles.signatureBlock, revealStyle(animSignature, 10)]}>
                <Text style={[styles.signatureLabel, { color: theme.textSoft }]}>
                  With warm regards,
                </Text>
                <Text style={[styles.signatureName, { color: theme.text }]}>
                  Guruprasath A M
                </Text>
              </Animated.View>

              <Animated.View style={[styles.cardButtonWrap, revealStyle(animButton, 14)]}>
                <SpringActionButton
                  label="Continue"
                  showArrow
                  accentColor={primaryAccent}
                  onPress={onContinue}
                />
              </Animated.View>
            </NeuCard>
          )}
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  content: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
  },
  splashInner: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  centerBlock: {
    width: '100%',
    alignItems: 'center',
  },
  logoWrap: {
    marginBottom: 20,
    alignItems: 'center',
  },
  brandEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    marginBottom: 6,
    textAlign: 'center',
  },
  appTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  tickerSlot: {
    height: 28,
    marginTop: 10,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  tickerText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  tickerSlotCompact: {
    height: 22,
    marginTop: 8,
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  tickerTextCompact: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 310,
  },
  bottomAction: {
    width: '100%',
    maxWidth: 330,
    marginTop: 38,
    alignItems: 'center',
  },
  greetingCard: {
    width: '100%',
    alignItems: 'center',
  },
  greetingIconWrap: {
    marginBottom: 14,
    alignItems: 'center',
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  greetingByline: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginTop: 4,
    textAlign: 'center',
  },
  greetingMessage: {
    fontSize: 14.2,
    lineHeight: 22,
    textAlign: 'center',
    fontWeight: '500',
  },
  divider: {
    width: 72,
    height: 2.5,
    borderRadius: 2,
    marginVertical: 18,
  },
  signatureBlock: {
    alignItems: 'center',
    width: '100%',
  },
  signatureLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  signatureName: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 3,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  cardButtonWrap: {
    width: '100%',
    marginTop: 22,
  },
  actionBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 18,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  actionBtnText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
