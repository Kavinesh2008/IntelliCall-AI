import { env } from '../../config/env.js';
import { TELEPHONY_PROVIDERS } from '../../constants/call.js';
import { ExotelProvider } from './ExotelProvider.js';
import { MockTelephonyProvider } from './MockTelephonyProvider.js';

const providers = {
  [TELEPHONY_PROVIDERS.MOCK]: new MockTelephonyProvider(),
  [TELEPHONY_PROVIDERS.EXOTEL]: new ExotelProvider(),
};

export const getTelephonyProvider = (providerName = null) => {
  const key = (providerName || env.telephonyProvider || 'mock').toUpperCase();
  if (key === TELEPHONY_PROVIDERS.EXOTEL) {
    return providers[TELEPHONY_PROVIDERS.EXOTEL];
  }
  return providers[TELEPHONY_PROVIDERS.MOCK];
};

export const getTelephonyProviderStatus = () => {
  const active = getTelephonyProvider();
  return {
    activeProvider: active.name,
    isSimulated: active.isSimulated,
    isConfigured: active.isConfigured(),
    availableProviders: Object.values(providers).map((p) => ({
      name: p.name,
      isSimulated: p.isSimulated,
      isConfigured: p.isConfigured(),
    })),
  };
};
