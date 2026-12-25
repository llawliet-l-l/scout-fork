import type { MetaResponse } from 'rango-sdk';

export function getEvmChains(
  blockchains: MetaResponse['blockchains'],
): ReadonlySet<string> {
  return new Set(
    blockchains
      .filter((blockchain) => blockchain.type === 'EVM')
      .map((blockchain) => blockchain.name),
  );
}

export function getChainAddressKey(
  blockchain: string,
  address: string,
  evmChains: ReadonlySet<string>,
): string {
  return `${blockchain}:${evmChains.has(blockchain) ? address.toLowerCase() : address}`;
}
