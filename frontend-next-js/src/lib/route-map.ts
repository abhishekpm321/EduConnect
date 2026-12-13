export const routeMappings = [
  { internal: "/", opaque: "/H7mQ2xP9vK4a" },
  { internal: "/login", opaque: "/L8qV2mN7xK4p" },
  { internal: "/register", opaque: "/R5tW9bC3nJ6y" },

  // Admin pages
  { internal: "/admin/dashboard", opaque: "/A7kP3mX9qL2v" },
  { internal: "/admin/approvals", opaque: "/B4nT8wR2yM6c" },
  { internal: "/admin/enrollments", opaque: "/C9xF5pK2vN7a" },
  { internal: "/admin/reports", opaque: "/D3qJ8mW6tP4z" },
  { internal: "/admin/settings", opaque: "/E6vL2nH9cR5x" },
  { internal: "/admin/students", opaque: "/F2wM7kQ4pX8n" },
  { internal: "/admin/subjects", opaque: "/G9rC3vT6mJ2b" },
  { internal: "/admin/teachers", opaque: "/I5pN8xL2qW7d" },
  { internal: "/admin/users", opaque: "/J4mR9tB6kY3c" },

  // Teacher pages
  { internal: "/teacher/dashboard", opaque: "/K8vQ2pM7xN5a" },
  { internal: "/teacher/chat", opaque: "/M3wL6rT9bC2x" },
  { internal: "/teacher/exams", opaque: "/N7kP4vJ8mQ5z" },
  { internal: "/teacher/learning-materials", opaque: "/P2xF9nR5tW6b" },
  { internal: "/teacher/meetings", opaque: "/Q6mC3yK8vL4p" },
  { internal: "/teacher/notes", opaque: "/T9rB5wN2xJ7k" },
  { internal: "/teacher/profile", opaque: "/V4pM8qL3nX6c" },
  { internal: "/teacher/results", opaque: "/W2kT7vR9mP5x" },
  { internal: "/teacher/students", opaque: "/X8nJ4cQ6pL2v" },
  { internal: "/teacher/study-materials", opaque: "/Y5mW9rK3tB7n" },
  { internal: "/teacher/subjects", opaque: "/Z3qL6xP8vN4m" },

  // Student pages
  { internal: "/student/dashboard", opaque: "/a7M2qX9vK4pB" },
  { internal: "/student/courses", opaque: "/b5N8wR3yT6cJ" },
  { internal: "/student/materials", opaque: "/c9P4mL7xQ2vF" },
  { internal: "/student/exams", opaque: "/d3K8nW5rJ9pM" },
  { internal: "/student/chat", opaque: "/e6V2qT9xB4mN" },
  { internal: "/student/meetings", opaque: "/f8R3wL6pK2xQ" },
] as const;

type RouteMapping = (typeof routeMappings)[number];

function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }

  return pathname;
}

// Convert an opaque browser URL into its existing Next.js page path.
export function getInternalPath(pathname: string): string | null {
  const path = normalizePath(pathname);

  for (const route of routeMappings) {
    if (path === route.opaque) {
      return route.internal;
    }

    // Dynamic teacher subject details:
    // /opaque-subject-route/publicId -> /teacher/subjects/publicId
    if (
      route.internal === "/teacher/subjects" &&
      path.startsWith(`${route.opaque}/`)
    ) {
      return `${route.internal}${path.slice(route.opaque.length)}`;
    }
  }

  return null;
}

// Convert an existing internal page path into its opaque browser URL.
export function getOpaquePath(pathname: string): string | null {
  const path = normalizePath(pathname);

  for (const route of routeMappings) {
    if (path === route.internal) {
      return route.opaque;
    }

    if (
      route.internal === "/teacher/subjects" &&
      path.startsWith(`${route.internal}/`)
    ) {
      return `${route.opaque}${path.slice(route.internal.length)}`;
    }
  }

  return null;
}