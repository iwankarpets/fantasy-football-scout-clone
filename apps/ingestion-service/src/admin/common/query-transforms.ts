export const parseBooleanQueryParam = ({ value }: { value: unknown }): unknown => {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return value;
};

export const parseIntegerListQueryParam = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  return value.split(',').map((item) => {
    const trimmed = item.trim();
    return trimmed === '' ? Number.NaN : Number(trimmed);
  });
};
