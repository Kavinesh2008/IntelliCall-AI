/**
 * Provider-independent telephony adapter interface.
 * Any cloud telephony provider must implement these methods.
 */
export class TelephonyProvider {
  get name() {
    throw new Error('Provider name getter must be implemented');
  }

  get isSimulated() {
    return false;
  }

  isConfigured() {
    return false;
  }

  async initiateCall(_params) {
    throw new Error('initiateCall() must be implemented');
  }

  async getCallDetails(_providerCallSid) {
    throw new Error('getCallDetails() must be implemented');
  }

  processCallStatus(_payload) {
    throw new Error('processCallStatus() must be implemented');
  }

  async getRecordingDetails(_providerCallSid) {
    throw new Error('getRecordingDetails() must be implemented');
  }

  verifyWebhookSignature(_req) {
    throw new Error('verifyWebhookSignature() must be implemented');
  }
}
