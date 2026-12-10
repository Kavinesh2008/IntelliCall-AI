import mongoose from 'mongoose';

/**
 * Runs work inside a MongoDB transaction when the deployment supports transactions
 * (replica sets such as MongoDB Atlas), and falls back gracefully on standalone setups.
 */
export const withTransactionIfSupported = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const isStandaloneError =
      error?.code === 20 ||
      /Transaction numbers are only allowed on a replica set member or mongos/i.test(
        error?.message || ''
      );

    if (isStandaloneError) {
      return work(null);
    }

    throw error;
  } finally {
    await session.endSession();
  }
};
