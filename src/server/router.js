/**
 * Compile a route pattern like `/api/tasks/:id/comments` into a regex + param list.
 * @param {string} pattern
 */
function compilePattern(pattern) {
  const paramNames = [];
  const escaped = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        paramNames.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');

  return {
    regex: new RegExp(`^${escaped}/?$`),
    paramNames
  };
}

/**
 * Lightweight zero-dependency HTTP router supporting middlewares and path parameters.
 */
export class Router {
  constructor() {
    this.routes = [];
    this.middlewares = [];
  }

  /**
   * Register global middleware executed before route matching.
   * @param {(ctx: object, next: () => Promise<void>) => Promise<void>} fn
   */
  use(fn) {
    this.middlewares.push(fn);
  }

  /**
   * Register a route handler for a given HTTP method and path pattern.
   * @param {string} method
   * @param {string} pattern
   * @param {...Function} handlers
   */
  register(method, pattern, ...handlers) {
    const { regex, paramNames } = compilePattern(pattern);
    this.routes.push({
      method: method.toUpperCase(),
      pattern,
      regex,
      paramNames,
      handlers
    });
  }

  get(pattern, ...handlers) {
    this.register('GET', pattern, ...handlers);
  }

  post(pattern, ...handlers) {
    this.register('POST', pattern, ...handlers);
  }

  patch(pattern, ...handlers) {
    this.register('PATCH', pattern, ...handlers);
  }

  put(pattern, ...handlers) {
    this.register('PUT', pattern, ...handlers);
  }

  delete(pattern, ...handlers) {
    this.register('DELETE', pattern, ...handlers);
  }

  /**
   * Match method + pathname against registered routes.
   * @param {string} method
   * @param {string} pathname
   */
  match(method, pathname) {
    const upper = method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== upper) {
        continue;
      }
      const matched = route.regex.exec(pathname);
      if (!matched) {
        continue;
      }
      const params = {};
      try {
        route.paramNames.forEach((name, idx) => {
          params[name] = decodeURIComponent(matched[idx + 1]);
        });
      } catch {
        return null;
      }
      return { route, params };
    }
    return null;
  }

  /**
   * Execute global middlewares and matched route handlers in sequence.
   * @param {object} ctx
   * @param {() => Promise<void>} fallback
   */
  async dispatch(ctx, fallback) {
    const hit = this.match(ctx.method, ctx.pathname);
    ctx.params = hit ? hit.params : {};
    const pipeline = [
      ...this.middlewares,
      ...(hit ? hit.route.handlers : [fallback])
    ];

    let index = -1;
    async function step(i) {
      if (i <= index) {
        throw new Error('next() called multiple times');
      }
      index = i;
      const fn = pipeline[i];
      if (!fn) {
        return;
      }
      await fn(ctx, () => step(i + 1));
    }

    await step(0);
  }
}
