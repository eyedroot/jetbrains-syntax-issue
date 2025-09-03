import {IconSymbol} from "@/components/ui/IconSymbol";
import { HeaderTitle, HeaderTitleProps, useHeaderHeight } from '@react-navigation/elements';
import {Image} from "expo-image";
import { useNavigation, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { Fragment, memo, ReactElement, ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform, Pressable,
  RefreshControl,
  StyleSheet, useColorScheme,
  View,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollViewOffset,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface CollapsibleHeaderWrapperProps {
  title: string;
  backgroundImageUrl?: string;
  backgroundColor?: string;
  backgroundOverlayColor?: string;
  backgroundOverlayOpacity?: number;
  imageHeight?: number;

  headerOverlayContent?: ReactNode;
  HeaderComponent?: ReactNode;
  headerRightContent?: (iconStyle: 'white' | 'black') => ReactNode;

  children: (props: {
    ref: React.Ref<any>;
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

    refreshControl?: ReactElement;
    ListHeaderComponent?: ReactElement;

    contentContainerStyle?: any;
    contentInsetBottom?: number;
    scrollEnabled?: boolean;
    showsVerticalScrollIndicator?: boolean;
  }) => ReactElement;

  startTransitionAt?: number;
  refreshing?: boolean;

  onRefresh?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;

  enablePullToRefresh?: boolean;
  enableParallaxAnimation?: boolean;
  enableScaleAnimation?: boolean;

  headerComponentContainerStyle?: any;
  headerComponentOffset?: number;
}

export default function CollapsibleHeaderImage({
  title,
  backgroundImageUrl,
  backgroundColor,
  backgroundOverlayColor,
  backgroundOverlayOpacity = 0.5,
  imageHeight = 250,
  headerOverlayContent,
  HeaderComponent,
  children,
  headerRightContent,
  startTransitionAt = 0.1,
  refreshing = false,
  onRefresh,
  onLayout,
  enablePullToRefresh = true,
  enableParallaxAnimation = true,
  enableScaleAnimation = true,
  headerComponentContainerStyle,
  headerComponentOffset = -140,
}: CollapsibleHeaderWrapperProps) {
  const router = useRouter();
  const navigation = useNavigation();
  const headerHeight = useHeaderHeight();
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();

  const scrollRef = useAnimatedRef<any>();
  const scrollOffsetY = useScrollViewOffset(scrollRef);

  const sharedImageHeight = useSharedValue(imageHeight);

  const [headerIconStyle, setHeaderIconStyle] = useState<'white' | 'black'>('white');
  const [statusBarStyle, setStatusBarStyle] = useState<'light' | 'dark'>('light');

  const imageStyleRange = useDerivedValue(() => {
    const start = sharedImageHeight.value * startTransitionAt;
    const end = sharedImageHeight.value - headerHeight;
    return [start, end];
  });

  useAnimatedReaction(
    () => scrollOffsetY.value < imageStyleRange.value[1],
    (shouldBeLight: boolean, prevShouldBeLight: boolean | null) => {
      if (shouldBeLight !== prevShouldBeLight) {
        const newStatusBarStyle = shouldBeLight ? 'light' : colorScheme === 'dark' ? 'light' : 'dark';

        runOnJS(setStatusBarStyle)(newStatusBarStyle);
        runOnJS(setHeaderIconStyle)(newStatusBarStyle === 'light' ? 'white' : 'black');
      }
    },
    [colorScheme]
  );

  const animatedHeaderTitleStyle = useAnimatedStyle(() => ({
    opacity: withTiming(scrollOffsetY.value > imageStyleRange.value[1] ? 1 : 0),
  }));

  const animatedHeaderBackgroundStyle = useAnimatedStyle(() => ({
    opacity: withTiming(scrollOffsetY.value > imageStyleRange.value[1] * 0.95 ? 1 : 0),
  }));

  const animatedImageOpacityStyle = useAnimatedStyle(() => ({
    opacity: enableParallaxAnimation
      ? interpolate(scrollOffsetY.value, imageStyleRange.value, [1, 0], Extrapolation.CLAMP)
      : 1,
  }));

  const animatedImageScaleStyle = useAnimatedStyle(() => ({
    transform: enableScaleAnimation
      ? [
        {
          translateY: interpolate(
            scrollOffsetY.value,
            [-sharedImageHeight.value, 0, sharedImageHeight.value],
            [-sharedImageHeight.value / 2, 0, sharedImageHeight.value * 0.75]
          ),
        },
        {
          scale: interpolate(scrollOffsetY.value, [-sharedImageHeight.value, 0, sharedImageHeight.value], [2, 1, 1]),
        },
      ]
      : [],
  }));

  const animatedOverlayContainerStyle = useAnimatedStyle(() => ({
    opacity: enableParallaxAnimation
      ? interpolate(scrollOffsetY.value, imageStyleRange.value, [1, 0], Extrapolation.CLAMP)
      : 1,
  }));

  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      headerTransparent: true,
      statusBarTranslucent: true,
      headerLeft: () => (
        <Pressable
          onPress={router.back}
          disabled={!router.canGoBack()}
        >
          <IconSymbol name="hourglass" size={24} color="white" />
        </Pressable>
      ),
      headerTitle: (props: HeaderTitleProps) => (
        <Animated.View style={animatedHeaderTitleStyle}>
          <HeaderTitle {...props}>{title}</HeaderTitle>
        </Animated.View>
      ),
      headerRight: () => headerRightContent?.(headerIconStyle),
      headerBackground: () => (
        <Animated.View
          style={[StyleSheet.absoluteFill, animatedHeaderBackgroundStyle]}
        />
      ),
      headerLeftContainerStyle: {
        paddingLeft: 16,
      },
      headerRightContainerStyle: {
        paddingRight: 16,
      },
      ...(Platform.OS === 'android' && {
        headerTitleAlign: 'center',
      }),
    });
  }, [
    navigation,
    animatedHeaderBackgroundStyle,
    animatedHeaderTitleStyle,
    router,
    title,
    headerIconStyle,
    headerRightContent,
  ]);

  const CombinedHeaderComponent = (
    <MemoizedHeaderComponent
      headerHeight={headerHeight}
      imageHeight={imageHeight}
      sharedImageHeight={sharedImageHeight}
      backgroundColor={backgroundColor}
      backgroundOverlayColor={backgroundOverlayColor}
      backgroundOverlayOpacity={backgroundOverlayOpacity}
      backgroundImageUrl={backgroundImageUrl}
      refreshing={refreshing}
      headerOverlayContent={headerOverlayContent}
      HeaderComponent={HeaderComponent}
      animatedImageOpacityStyle={animatedImageOpacityStyle}
      animatedImageScaleStyle={animatedImageScaleStyle}
      animatedOverlayContainerStyle={animatedOverlayContainerStyle}
      headerComponentOffset={headerComponentOffset}
      headerComponentContainerStyle={headerComponentContainerStyle}
    />
  );

  const refreshControl =
    enablePullToRefresh && onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined;

  return (
    <View onLayout={onLayout}>
      <StatusBar
        style={statusBarStyle}
        translucent
        backgroundColor={Platform.OS === 'ios' ? 'transparent' : undefined}
      />

      {children({
        ref: scrollRef,
        onScroll: undefined, // FlashList는 자체적으로 onScroll 처리
        refreshControl,
        ListHeaderComponent: CombinedHeaderComponent,
        contentContainerStyle: undefined,
        contentInsetBottom: insets.bottom + 80,
        scrollEnabled: true,
        showsVerticalScrollIndicator: false,
      })}
    </View>
  );
}

// eslint-disable-next-line react/display-name
const MemoizedHeaderComponent = memo<{
  headerHeight: number;
  imageHeight: number;
  sharedImageHeight: SharedValue<number>;
  backgroundColor?: string;
  backgroundOverlayColor?: string;
  backgroundOverlayOpacity?: number;
  backgroundImageUrl?: string;
  refreshing: boolean;
  headerOverlayContent?: ReactNode;
  HeaderComponent?: ReactNode;
  animatedImageOpacityStyle: any;
  animatedImageScaleStyle: any;
  animatedOverlayContainerStyle: any;
  headerComponentOffset: number;
  headerComponentContainerStyle?: any;
}>(
  ({
    headerHeight,
    imageHeight,
    sharedImageHeight,
    backgroundColor,
    backgroundOverlayColor,
    backgroundOverlayOpacity = 0.5,
    backgroundImageUrl,
    refreshing,
    headerOverlayContent,
    HeaderComponent,
    animatedImageOpacityStyle,
    animatedImageScaleStyle,
    animatedOverlayContainerStyle,
    headerComponentOffset,
    headerComponentContainerStyle,
  }) => {
    return (
      <Fragment>
        <View
          style={{ paddingTop: headerHeight, height: imageHeight }}
          onLayout={e => (sharedImageHeight.value = e.nativeEvent.layout.height)}
        >
          <Animated.View style={[StyleSheet.absoluteFill, animatedImageOpacityStyle, animatedImageScaleStyle]}>
            {backgroundOverlayColor && (
              <View
                style={{
                  flex: 1,
                  backgroundColor:
                    backgroundOverlayColor +
                    Math.round(backgroundOverlayOpacity * 255)
                      .toString(16)
                      .padStart(2, '0'),
                }}
              />
            )}
            {backgroundColor ? (
              <View style={{ flex: 1, backgroundColor }} />
            ) : backgroundImageUrl ? (
              <Image
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, height: imageHeight }}
                source={{ uri: backgroundImageUrl }}
              />
            ) : null}
            {refreshing && <ActivityIndicator style={StyleSheet.absoluteFill} />}
          </Animated.View>

          {headerOverlayContent && (
            <Animated.View
              style={[{ marginTop: headerHeight }, StyleSheet.absoluteFill, animatedOverlayContainerStyle]}
            >
              <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>{headerOverlayContent}</View>
            </Animated.View>
          )}
        </View>

        {HeaderComponent && (
          <View style={[{ marginTop: headerComponentOffset }, headerComponentContainerStyle]}>{HeaderComponent}</View>
        )}
      </Fragment>
    );
  }
);
