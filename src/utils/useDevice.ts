import { useState, useEffect } from 'react';

export interface DeviceInfo {
  isMobile: boolean;
  isTablet: boolean;
  isIPad: boolean;
  isIPhone: boolean;
  isDesktop: boolean;
  isTouch: boolean;
  orientation: 'portrait' | 'landscape';
  screenWidth: number;
  screenHeight: number;
}

export function getDeviceInfo(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      isTablet: false,
      isIPad: false,
      isIPhone: false,
      isDesktop: true,
      isTouch: false,
      orientation: 'landscape',
      screenWidth: 1200,
      screenHeight: 800,
    };
  }

  const ua = navigator.userAgent || '';
  const isTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  const isIPhone = /iPhone|iPod/i.test(ua);
  
  // iPadOS 13+ reports Macintosh in userAgent, but has touch points
  const isIPad = /iPad/i.test(ua) || (isTouch && /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isMobile = isIPhone || width < 768;
  const isTablet = isIPad || (width >= 768 && width <= 1024);
  const isDesktop = !isMobile && !isTablet;
  const orientation = width > height ? 'landscape' : 'portrait';

  return {
    isMobile,
    isTablet,
    isIPad,
    isIPhone,
    isDesktop,
    isTouch,
    orientation,
    screenWidth: width,
    screenHeight: height,
  };
}

export function useDevice(): DeviceInfo {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>(getDeviceInfo);

  useEffect(() => {
    const handleResize = () => {
      setDeviceInfo(getDeviceInfo());
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return deviceInfo;
}
