import { env } from '../../config/env.js';
import { TELEPHONY_PROVIDERS } from '../../constants/call.js';
import { AsteriskProvider } from './AsteriskProvider.js';
import { getAriClientStatus } from './AsteriskAriClient.js';
import { ExotelProvider } from './ExotelProvider.js';
import { MockTelephonyProvider } from './MockTelephonyProvider.js';
import { PlivoProvider } from './PlivoProvider.js';

const providers = {
  [TELEPHONY_PROVIDERS.MOCK]: new MockTelephonyProvider(),
  [TELEPHONY_PROVIDERS.ASTERISK]: new AsteriskProvider(),
  [TELEPHONY_PROVIDERS.EXOTEL]: new ExotelProvider(),
  [TELEPHONY_PROVIDERS.PLIVO]: new PlivoProvider(),
};

export const getTelephonyProvider = (providerName = null) => {
  const key = (providerName || env.telephonyProvider || 'mock').toUpperCase();
  if (key === TELEPHONY_PROVIDERS.EXOTEL) {
    return providers[TELEPHONY_PROVIDERS.EXOTEL];
  }
  if (key === TELEPHONY_PROVIDERS.ASTERISK) {
    return providers[TELEPHONY_PROVIDERS.ASTERISK];
  }
  if (key === TELEPHONY_PROVIDERS.PLIVO) {
    return providers[TELEPHONY_PROVIDERS.PLIVO];
  }
  return providers[TELEPHONY_PROVIDERS.MOCK];
};

export const getTelephonyProviderStatus = () => {
  const active = getTelephonyProvider();
  return {
    activeProvider: active.name,
    isSimulated: active.isSimulated,
    isConfigured: active.isConfigured(),
    ariEventStream: getAriClientStatus(),
    availableProviders: Object.values(providers).map((p) => ({
      name: p.name,
      isSimulated: p.isSimulated,
      isConfigured: p.isConfigured(),
    })),
  };
};
