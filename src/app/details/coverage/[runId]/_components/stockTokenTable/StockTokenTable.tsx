import type { ReactNode } from 'react';
import type { StockToken } from 'src/types/mod';

import { CHAIN_STATUS_TITLE_BY_CHAIN_STATUS } from 'src/app/details/coverage/[runId]/_lib/constants';
import { isNonBlankText } from 'src/app/details/coverage/[runId]/_lib/helpers';
import { SOURCE_TITLE_BY_SOURCE } from 'src/constants/mod';

const COLUMN_TITLES = [
  'Stock Issuer',
  'Asset id',
  'Issuer network',
  'Chain',
  'Address',
  'Listed',
  'Chain status',
  'Rango Price',
  'Rango symbol',
  'Rango decimals',
  'Rango logo',
] as const;

const LOGO_SIZE = 20;

export function StockTokenTable({
  stockTokens,
}: {
  stockTokens: StockToken[];
}): ReactNode {
  return (
    <div className="overflow-x-auto rounded border border-neutral-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-neutral-50 text-neutral-600">
          <tr>
            {COLUMN_TITLES.map((columnTitle) => (
              <th
                key={columnTitle}
                scope="col"
                className="px-3 py-2 font-medium">
                {columnTitle}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {stockTokens.map((stockToken) => (
            <tr
              key={[
                stockToken.stockIssuer,
                stockToken.assetId,
                stockToken.issuerNetwork,
                stockToken.blockchain,
                stockToken.address,
              ].join(':')}>
              <td className="px-3 py-2">
                {SOURCE_TITLE_BY_SOURCE[stockToken.stockIssuer]}
              </td>
              <td className="px-3 py-2 font-medium">{stockToken.assetId}</td>
              <td className="px-3 py-2">{stockToken.issuerNetwork}</td>
              <td className="px-3 py-2">{stockToken.blockchain ?? '—'}</td>
              <td className="px-3 py-2 font-mono text-xs break-all">
                {stockToken.address}
              </td>
              <td className="px-3 py-2">
                {stockToken.isListed ? 'Yes' : 'No'}
              </td>
              <td className="px-3 py-2">
                {CHAIN_STATUS_TITLE_BY_CHAIN_STATUS[stockToken.chainStatus]}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {stockToken.rangoPrice === null
                  ? ''
                  : `$${stockToken.rangoPrice}`}
              </td>
              <td className="px-3 py-2">{stockToken.rangoSymbol ?? ''}</td>
              <td className="px-3 py-2 tabular-nums">
                {stockToken.rangoDecimals ?? ''}
              </td>
              <td className="px-3 py-2">
                {isNonBlankText(stockToken.rangoLogo) && (
                  <img
                    src={stockToken.rangoLogo}
                    alt={`${stockToken.rangoSymbol ?? stockToken.assetId} logo`}
                    width={LOGO_SIZE}
                    height={LOGO_SIZE}
                    loading="lazy"
                    className="size-5 rounded-full object-contain"
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {stockTokens.length === 0 && (
        <p className="px-3 py-4 text-sm text-neutral-500">
          No Stock Tokens match these filters.
        </p>
      )}
    </div>
  );
}
