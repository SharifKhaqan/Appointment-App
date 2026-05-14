import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Animated,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width, height } = Dimensions.get('window');

// Intro slides for the landing carousel shown before the user enters the auth flow.
const slides = [
  {
    id: 'welcome',
    image: require('../../assets/images/Doctor1.jpg'),
    title: 'Welcome to\nKingston Hospital!',
  },
  {
    id: 'specialists',
    image: require('../../assets/images/Doctor2.jpg'),
    title: 'Access top\nDoctors & specialists',
  },
  {
    id: 'advice',
    image: require('../../assets/images/Doctor3.jpg'),
    title: 'Get Medical advice\nanywhere, anytime',
  },
] as const;

export default function Home() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (activeIndex === slides.length - 1) {
      return;
    }

    // Auto-advance the onboarding carousel until the user reaches the final slide.
    const timer = setTimeout(() => {
      const nextIndex = activeIndex + 1;
      scrollRef.current?.scrollTo({ x: nextIndex * width, animated: true });
      setActiveIndex(nextIndex);
    }, 5000);

    return () => clearTimeout(timer);
  }, [activeIndex]);

  const onMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    setActiveIndex(nextIndex);
  };

  const onSwipeContinue = () => {
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        style={styles.slider}>
        {slides.map((slide) => (
          <View key={slide.id} style={styles.slide}>
            <Image
              source={slide.image}
              style={StyleSheet.absoluteFillObject}
              contentFit="cover"
              contentPosition="center"
            />
            
            {/* Keep headline text inside the top safe area so it stays clear of notches/status bars. */}
            <View style={[styles.phraseContainer, { top: insets.top + 15 }]}>
              <Text style={styles.phraseText}>{slide.title}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Dots mirror the current slide index for both auto-scroll and manual swipes. */}
      <View style={[styles.dotsContainer, { top: insets.top + 105 }]}>
        {slides.map((slide, index) => (
          <View
            key={slide.id}
            style={[styles.dot, index === activeIndex && styles.dotActive]}
          />
        ))}
      </View>

      {/* The swipe CTA sits above the bottom safe area so it stays reachable across devices. */}
      <View style={[styles.bottomContainer, { bottom: Math.max(insets.bottom + 20, 40) }]}>
        <SwipeButton onSwipe={onSwipeContinue} />
      </View>
    </View>
  );
}

const SwipeButton = ({ onSwipe }: { onSwipe: () => void }) => {
  const pan = useRef(new Animated.ValueXY()).current;
  const trackWidth = width - 48; // padding 24 on each side
  const thumbWidth = 52;
  const maxTranslateX = trackWidth - thumbWidth - 8; // 4px padding inside track

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (e, gestureState) => {
        if (gestureState.dx > 0 && gestureState.dx < maxTranslateX) {
          pan.setValue({ x: gestureState.dx, y: 0 });
        }
      },
      onPanResponderRelease: (e, gestureState) => {
        // Require a mostly-complete swipe before navigating so accidental drags do not leave the screen.
        if (gestureState.dx > maxTranslateX * 0.65) {
          Animated.timing(pan, {
            toValue: { x: maxTranslateX, y: 0 },
            duration: 200,
            useNativeDriver: false,
          }).start(() => {
            onSwipe();
          });
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
          }).start();
        }
      }
    })
  ).current;

  return (
    <View style={styles.swipeTrack}>
      <Text style={styles.swipeText}>Swipe to continue</Text>
      <Animated.View
        style={[styles.swipeThumb, { transform: [{ translateX: pan.x }] }]}
        {...panResponder.panHandlers}
      >
        <Ionicons name="chevron-forward" size={26} color="#1F6E45" />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  slider: {
    flex: 1,
  },
  slide: {
    width,
    height: '100%',
  },
  phraseContainer: {
    position: 'absolute',
    left: 24,
    width: '80%',
    alignItems: 'flex-start',
  },
  phraseText: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 38,
    fontWeight: '800',
    textAlign: 'left',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  dotsContainer: {
    position: 'absolute',
    left: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#FFFFFF',
  },
  bottomContainer: {
    position: 'absolute',
    width: '100%',
    alignItems: 'center',
  },
  swipeTrack: {
    width: width - 48,
    height: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  swipeText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  swipeThumb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    position: 'absolute',
    left: 4,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
});
