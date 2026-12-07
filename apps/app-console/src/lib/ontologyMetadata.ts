interface TypeMetadata {
  apiName: string;
  description?: string;
}

interface ObjectTypeMetadata extends TypeMetadata {
  displayName?: string;
  primaryKeyApiName: string;
  properties: Record<string, { type: string; displayName?: string }>;
}

export interface LinkTypeMetadata extends TypeMetadata {
  objectTypeApiName: string;
  linkedObjectTypeApiName: string;
  cardinality: string;
}

// The in-memory store returns arrays and the PostgreSQL store returns pages.
type MetadataCollection<T> = T[] | { items: T[]; total: number };

export interface OntologyFullMetadata {
  objectTypes: MetadataCollection<ObjectTypeMetadata>;
  actionTypes: MetadataCollection<TypeMetadata>;
  linkTypes: MetadataCollection<LinkTypeMetadata>;
  interfaceTypes: MetadataCollection<TypeMetadata>;
}

export function metadataItems<T>(collection: MetadataCollection<T> | undefined): T[] {
  return Array.isArray(collection) ? collection : collection?.items ?? [];
}
