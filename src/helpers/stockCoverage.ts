import type { MetaResponse, Token } from 'rango-sdk';
import type {
  IssuerNetwork,
  IssuerStockToken,
  StockTokenCoverage,
} from 'src/types/mod';

import { RANGO_CHAIN_BY_ISSUER_NETWORK } from 'src/constants/mod';
import { getChainAddressKey, getEvmChains } from 'src/helpers/chainAddresses';

export function tryGetRangoChain(network: string): {
  issuerNetwork: IssuerNetwork;
  blockchain: string | null;
} {
  if (!isIssuerNetwork(network)) {
    throw new Error(
      `Issuer network ${network} is missing from RANGO_CHAIN_BY_ISSUER_NETWORK`,
    );
  }

  return {
    issuerNetwork: network,
    blockchain: RANGO_CHAIN_BY_ISSUER_NETWORK[network],
  };
}

export function getStockTokenCoverage(
  stockTokens: ReadonlyArray<IssuerStockToken>,
  rangoMetadata: MetaResponse,
): StockTokenCoverage[] {
  const evmChains = getEvmChains(rangoMetadata.blockchains);
  const enabledChains: ReadonlySet<string> = new Set(
    rangoMetadata.blockchains
      .filter((blockchain) => blockchain.enabled)
      .map((blockchain) => blockchain.name),
  );
  const listedTokenByChainAddress = new Map<string, Token>();
  for (const token of rangoMetadata.tokens) {
    if (token.address !== null) {
      listedTokenByChainAddress.set(
        getChainAddressKey(token.blockchain, token.address, evmChains),
        token,
      );
    }
  }

  return stockTokens.map((stockToken) => {
    const { blockchain, address } = stockToken;
    if (blockchain === null) {
      return {
        ...stockToken,
        chainStatus: 'unsupported',
        listedToken: null,
      };
    }

    return {
      ...stockToken,
      chainStatus: enabledChains.has(blockchain) ? 'enabled' : 'disabled',
      listedToken:
        listedTokenByChainAddress.get(
          getChainAddressKey(blockchain, address, evmChains),
        ) ?? null,
    };
  });
}

function isIssuerNetwork(network: string): network is IssuerNetwork {
  return Object.hasOwn(RANGO_CHAIN_BY_ISSUER_NETWORK, network);
}
