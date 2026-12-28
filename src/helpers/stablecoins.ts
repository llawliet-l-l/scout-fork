import type { MetaResponse, Token } from 'rango-sdk';

import { STABLECOIN_ADDRESS_BY_CHAIN } from 'src/constants/mod';
import { getChainAddressKey, getEvmChains } from 'src/helpers/chainAddresses';

export function getUsdcAndUsdtTokens(rangoMetadata: MetaResponse): Token[] {
  const evmChains = getEvmChains(rangoMetadata.blockchains);
  const stablecoinKeys: ReadonlySet<string> = new Set(
    Object.entries(STABLECOIN_ADDRESS_BY_CHAIN).flatMap(
      ([blockchain, addressByStablecoin]) =>
        Object.values(addressByStablecoin).flatMap((address) =>
          address === undefined
            ? []
            : [getChainAddressKey(blockchain, address, evmChains)],
        ),
    ),
  );

  return rangoMetadata.tokens.filter(
    (token) =>
      token.address !== null &&
      stablecoinKeys.has(
        getChainAddressKey(token.blockchain, token.address, evmChains),
      ),
  );
}
