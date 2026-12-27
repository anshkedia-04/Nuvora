import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { useTheme } from '../store/themeStore';
import { getApiErrorMessage } from '../services/api';
import { SHADOWS } from '../theme/colors';
import { useToast } from '../components/common/ToastProvider';

type AuthMode = 'login' | 'register';
type SheetStep = 'cta' | 'form';

interface AuthScreenProps {
  initialMode?: AuthMode;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

function NuvoraMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Defs>
        <LinearGradient id="nLeftMark" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#60A5FA" />
          <Stop offset="1" stopColor="#2563EB" />
        </LinearGradient>
        <LinearGradient id="nMidMark" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#93C5FD" />
          <Stop offset="1" stopColor="#1D4ED8" />
        </LinearGradient>
        <LinearGradient id="nRightMark" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#38BDF8" />
          <Stop offset="1" stopColor="#2563EB" />
        </LinearGradient>
      </Defs>
      <Rect x="7" y="7" width="11" height="34" rx="5.5" fill="url(#nLeftMark)" />
      <Rect x="30" y="7" width="11" height="34" rx="5.5" fill="url(#nRightMark)" />
      <Path
        d="M12.5 8.5 L35.5 39.5"
        stroke="url(#nMidMark)"
        strokeWidth="10.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function GoogleIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46c-.28 1.5-1.12 2.77-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.89l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11C3.25 21.33 7.31 24 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.27 14.29A7.19 7.19 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.6H1.27A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.27 5.4l4-3.11z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.67 1.27 6.6l4 3.11C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </Svg>
  );
}

function MicrosoftIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Rect x="2" y="2" width="9.5" height="9.5" fill="#F25022" />
      <Rect x="12.5" y="2" width="9.5" height="9.5" fill="#7FBA00" />
      <Rect x="2" y="12.5" width="9.5" height="9.5" fill="#00A4EF" />
      <Rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#FFB900" />
    </Svg>
  );
}

export function AuthScreen({ initialMode = 'login' }: AuthScreenProps) {
  const { login, register, isLoading } = useAuthStore();
  const { colors, isDark } = useTheme();
  const toast = useToast();

  const [step, setStep] = useState<SheetStep>('cta');
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Splash reveal animation values
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.82)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(16)).current;
  const heroLift = useRef(new Animated.Value(0)).current;
  const heroScale = useRef(new Animated.Value(1)).current;
  const sheetTranslateY = useRef(new Animated.Value(SCREEN_HEIGHT * 0.72)).current;
  const sheetOpacity = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(1)).current;
  const introDone = useRef(false);

  const isLogin = mode === 'login';
  const isForm = step === 'form';

  const revealSheetImmediately = useCallback(() => {
    if (introDone.current) return;
    introDone.current = true;
    logoScale.setValue(1);
    logoOpacity.setValue(1);
    haloScale.setValue(1.06);
    haloOpacity.setValue(0.45);
    titleOpacity.setValue(1);
    titleTranslateY.setValue(0);
    heroLift.setValue(-SCREEN_HEIGHT * 0.14);
    heroScale.setValue(0.86);
    sheetTranslateY.setValue(0);
    sheetOpacity.setValue(1);
  }, [
    haloOpacity,
    haloScale,
    heroLift,
    heroScale,
    logoOpacity,
    logoScale,
    sheetOpacity,
    sheetTranslateY,
    titleOpacity,
    titleTranslateY,
  ]);

  useEffect(() => {
    const animation = Animated.sequence([
      // Stage 1: Centered logo & soft halo reveal
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          tension: 55,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(haloScale, {
          toValue: 1.08,
          duration: 620,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(haloOpacity, {
          toValue: 0.55,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
      // Stage 2: Brand wordmark & tagline glide in
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(220),
      // Stage 3: Lift logo up + slide bottom sheet smoothly in
      Animated.parallel([
        Animated.timing(heroLift, {
          toValue: -SCREEN_HEIGHT * 0.14,
          duration: 540,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(heroScale, {
          toValue: 0.86,
          duration: 540,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 0,
          duration: 560,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetOpacity, {
          toValue: 1,
          duration: 360,
          useNativeDriver: true,
        }),
        Animated.timing(haloOpacity, {
          toValue: 0.42,
          duration: 420,
          useNativeDriver: true,
        }),
      ]),
    ]);

    animation.start(({ finished }) => {
      if (finished) {
        introDone.current = true;
      }
    });

    return () => {
      animation.stop();
    };
  }, [
    haloOpacity,
    haloScale,
    heroLift,
    heroScale,
    logoOpacity,
    logoScale,
    sheetOpacity,
    sheetTranslateY,
    titleOpacity,
    titleTranslateY,
  ]);

  const animateContentTransition = (callback: () => void) => {
    Animated.timing(contentFade, {
      toValue: 0,
      duration: 130,
      useNativeDriver: true,
    }).start(() => {
      callback();
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  };

  const openForm = (nextMode: AuthMode) => {
    setError(null);
    animateContentTransition(() => {
      setMode(nextMode);
      setStep('form');
    });
  };

  const backToCta = () => {
    setError(null);
    animateContentTransition(() => {
      setStep('cta');
    });
  };

  const switchMode = (next: AuthMode) => {
    if (next === mode) return;
    setError(null);
    animateContentTransition(() => {
      setMode(next);
    });
  };

  const handleSubmit = async () => {
    setError(null);
    if (!isLogin && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (!isLogin && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      if (isLogin) {
        await login(email.trim().toLowerCase(), password);
        toast.success('Welcome back to Nuvora!');
      } else {
        await register(name.trim(), email.trim().toLowerCase(), password);
        toast.success('Account created! Welcome to Nuvora.');
      }
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          isLogin ? 'Invalid email or password' : 'Could not create account'
        )
      );
    }
  };

  const handleSocialNotice = (provider: 'Google' | 'Microsoft') => {
    toast.info(`${provider} sign-in is coming soon. Please use email and password for now.`);
  };

  const handleForgotPassword = () => {
    toast.info('Contact your workspace admin to reset your password.');
  };

  const sheetBg = isDark ? '#0F172A' : '#FFFFFF';
  const inputBg = isDark ? '#1E293B' : '#F4F7FC';
  const inputBorder = isDark ? '#334155' : '#E2E8F0';
  const tabBg = isDark ? '#1E293B' : '#EEF4FB';
  const accentBlue = isDark ? '#3B82F6' : '#2563EB';
  const primaryText = isDark ? '#F8FAFC' : '#0F172A';
  const mutedText = isDark ? '#94A3B8' : '#64748B';

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#0C1E3E' : '#1D4ED8' }]}>
      {/* Airy Sky-Blue / Mist Full-Screen Gradient Backdrop */}
      <Svg
        style={StyleSheet.absoluteFill}
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 390 844"
      >
        <Defs>
          <LinearGradient id="skyBackdrop" x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor={isDark ? '#0B1B3A' : '#0EA5E9'} />
            <Stop offset="0.45" stopColor={isDark ? '#13316B' : '#2563EB'} />
            <Stop offset="0.82" stopColor={isDark ? '#0F2552' : '#60A5FA'} />
            <Stop offset="1" stopColor={isDark ? '#0F172A' : '#DBEAFE'} />
          </LinearGradient>
          <RadialGradient id="softOrbTop" cx="50%" cy="22%" r="52%">
            <Stop offset="0" stopColor="#BAE6FD" stopOpacity={isDark ? '0.2' : '0.45'} />
            <Stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="softOrbSide" cx="85%" cy="56%" r="40%">
            <Stop offset="0" stopColor="#E0F2FE" stopOpacity={isDark ? '0.14' : '0.32'} />
            <Stop offset="1" stopColor="#60A5FA" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="390" height="844" fill="url(#skyBackdrop)" />
        <Circle cx="195" cy="210" r="210" fill="url(#softOrbTop)" />
        <Circle cx="330" cy="460" r="150" fill="url(#softOrbSide)" />
      </Svg>

      {/* Tap anywhere during intro to skip immediately */}
      <Pressable style={styles.flex} onPress={revealSheetImmediately}>
        <SafeAreaView style={styles.flex} edges={['top']}>
          {/* Centered Animated Logo Splash -> Lifts Up cleanly */}
          <View style={styles.heroStage} pointerEvents="none">
            <Animated.View
              style={[
                styles.heroContent,
                {
                  transform: [{ translateY: heroLift }, { scale: heroScale }],
                },
              ]}
            >
              <View style={styles.logoBadgeWrap}>
                <Animated.View
                  style={[
                    styles.haloRing,
                    {
                      opacity: haloOpacity,
                      transform: [{ scale: haloScale }],
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.logoBadge,
                    {
                      opacity: logoOpacity,
                      transform: [{ scale: logoScale }],
                    },
                  ]}
                >
                  <NuvoraMark size={52} />
                </Animated.View>
              </View>

              <Animated.View
                style={[
                  styles.brandCopy,
                  {
                    opacity: titleOpacity,
                    transform: [{ translateY: titleTranslateY }],
                  },
                ]}
              >
                <Text style={styles.brandWordmark}>Nuvora</Text>
                <Text style={styles.brandTagline}>
                  Create. Collaborate. Get Work Done.
                </Text>
              </Animated.View>
            </Animated.View>
          </View>
        </SafeAreaView>
      </Pressable>

      {/* Sliding Bottom Sheet (CTA first -> Smooth Form Transition) */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetOuter}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              maxHeight: isForm ? SCREEN_HEIGHT * 0.78 : SCREEN_HEIGHT * 0.46,
              opacity: sheetOpacity,
              transform: [{ translateY: sheetTranslateY }],
            },
          ]}
        >
          <SafeAreaView edges={['bottom']} style={styles.sheetSafe}>
            {/* Drag Handle Indicator */}
            <View style={styles.handleWrap}>
              <View
                style={[
                  styles.handle,
                  { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
                ]}
              />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetScroll}
            >
              <Animated.View style={{ opacity: contentFade }}>
                {!isForm ? (
                  /* Sliding Bottom CTA Sheet */
                  <View style={styles.ctaView}>
                    <Text style={[styles.ctaTitle, { color: primaryText }]}>
                      Your calm, smart workspace
                    </Text>
                    <Text style={[styles.ctaSubtitle, { color: mutedText }]}>
                      Write documents, collaborate in real time, and elevate every draft with AI.
                    </Text>

                    <TouchableOpacity
                      style={[styles.primaryPill, { backgroundColor: accentBlue }]}
                      onPress={() => openForm('register')}
                      activeOpacity={0.88}
                    >
                      <Text style={styles.primaryPillText}>Get Started</Text>
                      <ArrowRight size={18} color="#FFFFFF" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.secondaryPill,
                        {
                          borderColor: inputBorder,
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        },
                      ]}
                      onPress={() => openForm('login')}
                      activeOpacity={0.82}
                    >
                      <Text style={[styles.secondaryPillText, { color: primaryText }]}>
                        I already have an account
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  /* Login / Sign Up Form inside the same Sheet */
                  <View>
                    <View style={styles.formHeaderRow}>
                      <TouchableOpacity
                        style={[
                          styles.backBtn,
                          {
                            backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                          },
                        ]}
                        onPress={backToCta}
                        activeOpacity={0.75}
                      >
                        <ArrowLeft size={18} color={primaryText} />
                      </TouchableOpacity>

                      {/* Segmented Toggle */}
                      <View style={[styles.tabTrack, { backgroundColor: tabBg }]}>
                        <TouchableOpacity
                          style={[
                            styles.tabBtn,
                            isLogin && { backgroundColor: accentBlue },
                          ]}
                          onPress={() => switchMode('login')}
                          activeOpacity={0.85}
                        >
                          <Text
                            style={[
                              styles.tabText,
                              { color: isLogin ? '#FFFFFF' : mutedText },
                            ]}
                          >
                            Sign In
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.tabBtn,
                            !isLogin && { backgroundColor: accentBlue },
                          ]}
                          onPress={() => switchMode('register')}
                          activeOpacity={0.85}
                        >
                          <Text
                            style={[
                              styles.tabText,
                              { color: !isLogin ? '#FFFFFF' : mutedText },
                            ]}
                          >
                            Sign Up
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <Text style={[styles.heading, { color: primaryText }]}>
                      {isLogin ? 'Welcome back' : 'Create your account'}
                    </Text>
                    <Text style={[styles.subheading, { color: mutedText }]}>
                      {isLogin
                        ? 'Sign in to access your documents and workspace.'
                        : 'Get started with Nuvora in seconds.'}
                    </Text>

                    {error ? (
                      <View style={[styles.errorBox, { backgroundColor: colors.dangerLight }]}>
                        <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
                      </View>
                    ) : null}

                    {!isLogin ? (
                      <View style={styles.field}>
                        <Text style={[styles.label, { color: primaryText }]}>Full Name</Text>
                        <View
                          style={[
                            styles.inputWrap,
                            { backgroundColor: inputBg, borderColor: inputBorder },
                          ]}
                        >
                          <UserIcon size={18} color={mutedText} />
                          <TextInput
                            style={[styles.input, { color: primaryText }]}
                            placeholder="Your full name"
                            placeholderTextColor={colors.textLight}
                            value={name}
                            onChangeText={setName}
                            autoCapitalize="words"
                          />
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.field}>
                      <Text style={[styles.label, { color: primaryText }]}>Email</Text>
                      <View
                        style={[
                          styles.inputWrap,
                          { backgroundColor: inputBg, borderColor: inputBorder },
                        ]}
                      >
                        <Mail size={18} color={mutedText} />
                        <TextInput
                          style={[styles.input, { color: primaryText }]}
                          placeholder="you@company.com"
                          placeholderTextColor={colors.textLight}
                          value={email}
                          onChangeText={setEmail}
                          autoCapitalize="none"
                          keyboardType="email-address"
                          autoComplete="email"
                        />
                      </View>
                    </View>

                    <View style={styles.field}>
                      <Text style={[styles.label, { color: primaryText }]}>Password</Text>
                      <View
                        style={[
                          styles.inputWrap,
                          { backgroundColor: inputBg, borderColor: inputBorder },
                        ]}
                      >
                        <Lock size={18} color={mutedText} />
                        <TextInput
                          style={[styles.input, { color: primaryText }]}
                          placeholder={isLogin ? 'Enter your password' : 'At least 6 characters'}
                          placeholderTextColor={colors.textLight}
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoComplete={isLogin ? 'password' : 'new-password'}
                        />
                        <TouchableOpacity
                          onPress={() => setShowPassword((prev) => !prev)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          {showPassword ? (
                            <EyeOff size={18} color={mutedText} />
                          ) : (
                            <Eye size={18} color={mutedText} />
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>

                    {isLogin ? (
                      <View style={styles.optionsRow}>
                        <TouchableOpacity
                          style={styles.rememberRow}
                          onPress={() => setRememberMe((v) => !v)}
                          activeOpacity={0.75}
                        >
                          <View
                            style={[
                              styles.checkbox,
                              {
                                backgroundColor: rememberMe ? accentBlue : 'transparent',
                                borderColor: rememberMe ? accentBlue : inputBorder,
                              },
                            ]}
                          >
                            {rememberMe ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
                          </View>
                          <Text style={[styles.rememberText, { color: mutedText }]}>
                            Remember me
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity onPress={handleForgotPassword}>
                          <Text style={[styles.forgotText, { color: accentBlue }]}>
                            Forgot password?
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    <TouchableOpacity
                      style={[
                        styles.primaryPill,
                        { backgroundColor: accentBlue },
                        isLoading && styles.disabled,
                      ]}
                      onPress={() => void handleSubmit()}
                      disabled={isLoading}
                      activeOpacity={0.88}
                    >
                      {isLoading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Text style={styles.primaryPillText}>
                            {isLogin ? 'Sign In' : 'Create Account'}
                          </Text>
                          <ArrowRight size={18} color="#FFFFFF" />
                        </>
                      )}
                    </TouchableOpacity>

                    <View style={styles.dividerRow}>
                      <View style={[styles.dividerLine, { backgroundColor: inputBorder }]} />
                      <Text style={[styles.dividerText, { color: mutedText }]}>
                        Or continue with
                      </Text>
                      <View style={[styles.dividerLine, { backgroundColor: inputBorder }]} />
                    </View>

                    <View style={styles.socialRow}>
                      <TouchableOpacity
                        style={[
                          styles.socialBtn,
                          {
                            borderColor: inputBorder,
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                          },
                        ]}
                        onPress={() => handleSocialNotice('Google')}
                        activeOpacity={0.78}
                      >
                        <GoogleIcon />
                        <Text style={[styles.socialText, { color: primaryText }]}>Google</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.socialBtn,
                          {
                            borderColor: inputBorder,
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                          },
                        ]}
                        onPress={() => handleSocialNotice('Microsoft')}
                        activeOpacity={0.78}
                      >
                        <MicrosoftIcon />
                        <Text style={[styles.socialText, { color: primaryText }]}>Microsoft</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </Animated.View>
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  heroStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  heroContent: {
    alignItems: 'center',
  },
  logoBadgeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  haloRing: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 63,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  logoBadge: {
    width: 92,
    height: 92,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.lg,
  },
  brandCopy: {
    alignItems: 'center',
  },
  brandWordmark: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.9,
  },
  brandTagline: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.92)',
    letterSpacing: 0.1,
  },
  sheetOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: 22,
    paddingTop: 10,
    ...SHADOWS.lg,
  },
  sheetSafe: {
    paddingBottom: 10,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 14,
  },
  handle: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
  },
  sheetScroll: {
    paddingBottom: 16,
  },
  ctaView: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 6,
  },
  ctaTitle: {
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  ctaSubtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  primaryPill: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.md,
  },
  primaryPillText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryPill: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryPillText: {
    fontSize: 15,
    fontWeight: '700',
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTrack: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subheading: {
    fontSize: 13.5,
    marginTop: 4,
    marginBottom: 16,
  },
  errorBox: {
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },
  field: {
    marginBottom: 13,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputWrap: {
    height: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 16,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    fontSize: 13,
    fontWeight: '500',
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.65,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialBtn: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  socialText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
