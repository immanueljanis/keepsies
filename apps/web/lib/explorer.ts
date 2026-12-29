const EXPLORER = "https://stellar.expert/explorer/testnet";

export const transactionLink = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const accountLink = (address: string) => `${EXPLORER}/account/${address}`;
