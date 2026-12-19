export const CACHE_KEYS = {
  PROJECTS: {
    LIST: "projects:list",
    DETAIL: (id: number | string) => `projects:${id}`,
  },

  BRANCHES: {
    LIST: "branches:list",
    DETAIL: (id: number | string) => `branches:${id}`,
    STATISTICS: (id: number | string) => `branches:${id}:statistics`,
  },

  DASHBOARD: {
    SUMMARY: (role: string, scope: string) => `dashboard:${role}:${scope}`,
  },

  ANALYTICS: {
    REPORT: (type: string, params: string) => `analytics:${type}:${params}`,
  },

  REPORTS: {
    DATA: (type: string, params: string) => `report:${type}:${params}`,
  },
} as const;

export const CACHE_TTL = {
  SHORT: 60,
  MEDIUM: 300,
  LONG: 900,
} as const;