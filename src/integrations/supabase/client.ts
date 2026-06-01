// Mock Supabase Client Bridge
// This file replaces the remote Supabase SDK and transparently routes all 
// queries and edge function invocations to your local PostgreSQL Express backend server.

interface QueryOptions {
  selectFields: string;
  ilikeField: string;
  ilikeValue: string;
  orderField: string;
  orderAscending: boolean;
  limitVal: number;
}

class QueryBuilder {
  private tableName: string;
  private options: QueryOptions;

  constructor(tableName: string) {
    this.tableName = tableName;
    this.options = {
      selectFields: '*',
      ilikeField: '',
      ilikeValue: '',
      orderField: '',
      orderAscending: true,
      limitVal: 50,
    };
  }

  select(fields?: string) {
    if (fields) {
      this.options.selectFields = fields;
    }
    return this;
  }

  ilike(column: string, pattern: string) {
    this.options.ilikeField = column;
    this.options.ilikeValue = pattern;
    return this;
  }

  order(column: string, config?: { ascending?: boolean }) {
    this.options.orderField = column;
    if (config && config.ascending !== undefined) {
      this.options.orderAscending = config.ascending;
    }
    return this;
  }

  limit(value: number) {
    this.options.limitVal = value;
    return this;
  }

  // Thenable signature to allow direct 'await' support (behaves as a Promise)
  async then(onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) {
    try {
      const response = await fetch('http://localhost:3000/api/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tableName: this.tableName,
          ...this.options,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `HTTP ${response.status}`);
      }

      const rows = await response.json();
      const payload = { data: rows, error: null };
      return onfulfilled ? onfulfilled(payload) : payload;
    } catch (err) {
      console.error(`Local DB Query Error [${this.tableName}]:`, err);
      const payload = {
        data: null,
        error: err instanceof Error ? err : new Error(String(err)),
      };
      return onfulfilled ? onfulfilled(payload) : payload;
    }
  }
}

export const supabase = {
  // Database Query Builder Interface
  from: (tableName: string) => {
    return new QueryBuilder(tableName);
  },

  // Functions / Local APIs Invocations
  functions: {
    invoke: async (functionName: string, options?: { body?: any }) => {
      console.log(`[Supabase Bridge] Invoking local API "/api/${functionName}"...`);
      try {
        const response = await fetch(`http://localhost:3000/api/${functionName}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(options?.body || {}),
        });

        if (!response.ok) {
          const errText = await response.text();
          return { data: null, error: new Error(errText || `HTTP ${response.status}`) };
        }

        const data = await response.json();
        return { data, error: null };
      } catch (err) {
        console.error(`[Supabase Bridge] Error invoking "/api/${functionName}":`, err);
        return {
          data: null,
          error: err instanceof Error ? err : new Error(String(err)),
        };
      }
    },
  },

  // Storage / Local File Upload Interface
  storage: {
    from: (bucketName: string) => ({
      upload: async (fileName: string, file: File) => {
        console.log(`[Supabase Bridge] Uploading file to local endpoint "/api/upload/${bucketName}"...`);
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('fileName', fileName);

          const response = await fetch(`http://localhost:3000/api/upload/${bucketName}`, {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            const errText = await response.text();
            return { data: null, error: new Error(errText || `HTTP ${response.status}`) };
          }

          const data = await response.json();
          return { data, error: null };
        } catch (err) {
          console.error('[Supabase Bridge] File upload error:', err);
          return {
            data: null,
            error: err instanceof Error ? err : new Error(String(err)),
          };
        }
      },
    }),
  },
};