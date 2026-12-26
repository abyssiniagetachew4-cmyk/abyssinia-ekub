const transient = new Set(["P1001", "P1002", "P1017", "P2024"]);

export function connectionFailed(error: unknown) {
  if (!(error instanceof Error)) return false;
  const code = "code" in error ? error.code : "errorCode" in error ? error.errorCode : undefined;
  if (typeof code === "string") return transient.has(code);
  // Prisma 6 can omit errorCode when the first connection fails.
  return error.name === "PrismaClientInitializationError" &&
    /Can't reach database server|Timed out fetching a new connection from the connection pool/.test(error.message);
}

// Only for independent reads. Never replay a write or part of a transaction.
export async function readWithRetry<T>(read: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    return await read();
  } catch (error) {
    // A full pool timeout already kept the user waiting. Offer manual retry instead.
    if (!connectionFailed(error) || Date.now() - started >= 25000) throw error;
    await new Promise(resolve => setTimeout(resolve, 500));
    return read();
  }
}