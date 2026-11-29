'use client';

import type { ReactNode } from 'react';
import type { StockTokenFilters } from 'src/app/details/coverage/[runId]/_lib/types';

import { useState } from 'react';

import { CHAIN_STATUS_TITLE_BY_CHAIN_STATUS } from 'src/app/details/coverage/[runId]/_lib/constants';
import {
  CHAIN_STATUSES,
  SOURCE_TITLE_BY_SOURCE,
  STOCK_ISSUERS,
} from 'src/constants/mod';

type FilterOption<Value extends string> = { value: Value; title: string };

const STOCK_ISSUER_OPTIONS: ReadonlyArray<
  FilterOption<NonNullable<StockTokenFilters['stockIssuer']>>
> = STOCK_ISSUERS.map((stockIssuer) => ({
  value: stockIssuer,
  title: SOURCE_TITLE_BY_SOURCE[stockIssuer],
}));
const LISTING_OPTIONS: ReadonlyArray<
  FilterOption<NonNullable<StockTokenFilters['listing']>>
> = [
  { value: 'listed', title: 'Listed' },
  { value: 'unlisted', title: 'Not Listed' },
];
const CHAIN_STATUS_OPTIONS: ReadonlyArray<
  FilterOption<NonNullable<StockTokenFilters['chainStatus']>>
> = CHAIN_STATUSES.map((chainStatus) => ({
  value: chainStatus,
  title: CHAIN_STATUS_TITLE_BY_CHAIN_STATUS[chainStatus],
}));
const PRICING_OPTIONS: ReadonlyArray<
  FilterOption<NonNullable<StockTokenFilters['pricing']>>
> = [
  { value: 'priced', title: 'Priced' },
  { value: 'unpriced', title: 'Unpriced' },
];
const METADATA_OPTIONS: ReadonlyArray<
  FilterOption<NonNullable<StockTokenFilters['metadata']>>
> = [
  { value: 'complete', title: 'Complete' },
  { value: 'missing', title: 'Missing' },
];

export function StockTokenFilterBar({
  filters,
  chainNames,
  downloadButton,
  onFilterChange,
}: {
  filters: StockTokenFilters;
  chainNames: string[];
  downloadButton: ReactNode;
  onFilterChange: <Filter extends keyof StockTokenFilters>(
    filter: Filter,
    value: StockTokenFilters[Filter],
  ) => void;
}): ReactNode {
  const [chainText, setChainText] = useState(filters.chainName ?? '');
  const [syncedChainName, setSyncedChainName] = useState(filters.chainName);
  if (filters.chainName !== syncedChainName) {
    setSyncedChainName(filters.chainName);
    setChainText(filters.chainName ?? '');
  }

  return (
    <form
      id="raw-data-filters"
      role="search"
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-wrap items-end gap-3 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-neutral-600">Search</span>
        <input
          id="raw-data-search"
          type="search"
          placeholder="Asset id, address or chain"
          value={filters.search}
          onChange={(event) => onFilterChange('search', event.target.value)}
          className="w-64 rounded border border-neutral-300 px-2 py-1"
        />
      </label>
      <FilterSelect
        id="raw-data-stock-issuer"
        title="Stock Issuer"
        options={STOCK_ISSUER_OPTIONS}
        value={filters.stockIssuer}
        onChange={(value) => onFilterChange('stockIssuer', value)}
      />
      <label className="flex flex-col gap-1">
        <span className="text-neutral-600">Chain</span>
        <input
          id="raw-data-chain"
          role="combobox"
          list="raw-data-chains"
          placeholder="All chains"
          autoComplete="off"
          value={chainText}
          onChange={(event) => {
            const text = event.target.value;
            setChainText(text);
            const isChainOrEmpty = text === '' || chainNames.includes(text);
            if (isChainOrEmpty) {
              onFilterChange('chainName', text || null);
            }
          }}
          className="w-44 rounded border border-neutral-300 px-2 py-1"
        />
        <datalist id="raw-data-chains">
          {chainNames.map((chainName) => (
            <option
              key={chainName}
              id={`raw-data-chain-${chainName}`}
              value={chainName}
            />
          ))}
        </datalist>
      </label>
      <FilterSelect
        id="raw-data-listing"
        title="Listed"
        options={LISTING_OPTIONS}
        value={filters.listing}
        onChange={(value) => onFilterChange('listing', value)}
      />
      <FilterSelect
        id="raw-data-chain-status"
        title="Chain status"
        options={CHAIN_STATUS_OPTIONS}
        value={filters.chainStatus}
        onChange={(value) => onFilterChange('chainStatus', value)}
      />
      <FilterSelect
        id="raw-data-pricing"
        title="Rango Price"
        options={PRICING_OPTIONS}
        value={filters.pricing}
        onChange={(value) => onFilterChange('pricing', value)}
      />
      <FilterSelect
        id="raw-data-metadata"
        title="Metadata"
        options={METADATA_OPTIONS}
        value={filters.metadata}
        onChange={(value) => onFilterChange('metadata', value)}
      />
      <div className="ml-auto">{downloadButton}</div>
    </form>
  );
}

function FilterSelect<Value extends string>({
  id,
  title,
  options,
  value,
  onChange,
}: {
  id: string;
  title: string;
  options: ReadonlyArray<FilterOption<Value>>;
  value: Value | null;
  onChange: (value: Value | null) => void;
}): ReactNode {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-neutral-600">{title}</span>
      <select
        id={id}
        value={value ?? ''}
        onChange={(event) =>
          onChange(
            options.find((option) => option.value === event.target.value)
              ?.value ?? null,
          )
        }
        className="rounded border border-neutral-300 bg-white px-2 py-1 text-sm">
        <option id={`${id}-all`} value="">
          All
        </option>
        {options.map((option) => (
          <option
            key={option.value}
            id={`${id}-${option.value}`}
            value={option.value}>
            {option.title}
          </option>
        ))}
      </select>
    </label>
  );
}
