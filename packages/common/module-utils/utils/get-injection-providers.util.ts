/**
 * @module module-utils/utils/get-injection-providers
 * @description 获取注入提供者的工具函数
 *
 * 本文件提供了从提供者列表中递归查找所需依赖的工具函数。
 * 主要用于支持 ConfigurableModuleAsyncOptions 的 provideInjectionTokensFrom 选项，
 * 使嵌套的异步模块能够访问父模块中定义的提供者。
 *
 * @example 使用场景
 * ```typescript
 * // 父模块定义了一些提供者
 * const parentProviders: Provider[] = [
 *   EnvService,
 *   {
 *     provide: 'DB_CONFIG',
 *     useFactory: (env: EnvService) => ({
 *       host: env.get('DB_HOST'),
 *       port: env.get('DB_PORT'),
 *     }),
 *     inject: [EnvService],
 *   },
 *   {
 *     provide: 'CACHE_CONFIG',
 *     useFactory: (dbConfig) => ({
 *       redis: dbConfig.host,
 *     }),
 *     inject: ['DB_CONFIG'],  // 依赖 DB_CONFIG
 *   },
 * ];
 *
 * // 子模块需要使用 CACHE_CONFIG
 * ChildModule.forRootAsync({
 *   useFactory: (cacheConfig) => ({ ...cacheConfig }),
 *   inject: ['CACHE_CONFIG'],
 *   provideInjectionTokensFrom: parentProviders,  // 传入父级提供者
 * });
 *
 * // getInjectionProviders 会递归查找：
 * // 1. CACHE_CONFIG 提供者
 * // 2. CACHE_CONFIG 依赖的 DB_CONFIG 提供者
 * // 3. DB_CONFIG 依赖的 EnvService 提供者
 * ```
 */

import { isUndefined } from '../../utils/shared.utils';
import {
  FactoryProvider,
  InjectionToken,
  OptionalFactoryDependency,
  Provider,
} from '../../interfaces';

/**
 * 检查值是否为可选工厂依赖对象
 *
 * 可选工厂依赖是一个包含 token 和 optional 属性的对象，
 * 用于在 inject 数组中标记某个依赖是可选的。
 *
 * @param value - 要检查的值
 * @returns 如果是 OptionalFactoryDependency 则返回 true
 *
 * @example
 * ```typescript
 * // 普通注入令牌
 * const normalToken = ConfigService;  // false
 * const stringToken = 'CONFIG';       // false
 *
 * // 可选工厂依赖
 * const optionalDep = { token: Logger, optional: true };  // true
 *
 * // 在 inject 数组中使用
 * {
 *   useFactory: (config, logger?) => ({ ... }),
 *   inject: [
 *     ConfigService,                    // 必需依赖
 *     { token: Logger, optional: true } // 可选依赖
 *   ],
 * }
 * ```
 */
function isOptionalFactoryDependency(
  value: InjectionToken | OptionalFactoryDependency,
): value is OptionalFactoryDependency {
  return (
    !isUndefined((value as OptionalFactoryDependency).token) &&
    !isUndefined((value as OptionalFactoryDependency).optional) &&
    !(value as any).prototype
  );
}

/**
 * 将注入项映射为令牌
 *
 * 如果是可选工厂依赖，提取其 token 属性；否则直接返回。
 *
 * @param t - 注入令牌或可选工厂依赖
 * @returns 注入令牌
 */
const mapInjectToTokens = (
  t: InjectionToken | OptionalFactoryDependency,
): InjectionToken => (isOptionalFactoryDependency(t) ? t.token : t);

/**
 * 从提供者列表中递归获取所需的注入提供者
 *
 * 此函数接收一个提供者列表和所需的注入令牌数组，
 * 递归查找所有必要的提供者（包括它们的依赖）。
 *
 * 工作原理：
 * 1. 从 tokens 数组开始，在 providers 中查找匹配的提供者
 * 2. 将匹配的提供者加入结果数组
 * 3. 提取这些提供者的 inject 依赖，作为新的搜索目标
 * 4. 重复步骤 1-3，直到没有新的依赖需要查找
 *
 * @param providers - 可用的提供者列表（通常是父模块的提供者）
 * @param tokens - 需要的注入令牌数组
 * @returns 所有必需的提供者数组（包括递归依赖）
 *
 * @example 基本用法
 * ```typescript
 * const providers: Provider[] = [
 *   ConfigService,
 *   {
 *     provide: 'OPTIONS',
 *     useFactory: (config: ConfigService) => config.get('options'),
 *     inject: [ConfigService],
 *   },
 * ];
 *
 * const needed = getInjectionProviders(providers, ['OPTIONS']);
 * // 返回: [OPTIONS 提供者, ConfigService]
 * // 因为 OPTIONS 依赖 ConfigService
 * ```
 *
 * @example 复杂的依赖链
 * ```typescript
 * const providers: Provider[] = [
 *   // 第一层
 *   EnvService,
 *
 *   // 第二层，依赖 EnvService
 *   {
 *     provide: 'DB_CONFIG',
 *     useFactory: (env: EnvService) => ({
 *       host: env.get('DB_HOST'),
 *     }),
 *     inject: [EnvService],
 *   },
 *
 *   // 第三层，依赖 DB_CONFIG
 *   {
 *     provide: 'CONNECTION',
 *     useFactory: (dbConfig) => createConnection(dbConfig),
 *     inject: ['DB_CONFIG'],
 *   },
 * ];
 *
 * // 只请求 CONNECTION，但会递归获取所有依赖
 * const needed = getInjectionProviders(providers, ['CONNECTION']);
 * // 返回: [CONNECTION, DB_CONFIG, EnvService]
 * ```
 *
 * @example 在异步模块配置中的实际应用
 * ```typescript
 * // 父模块
 * @Module({
 *   providers: [
 *     {
 *       provide: 'REDIS_CONFIG',
 *       useFactory: (config: ConfigService) => ({
 *         host: config.get('REDIS_HOST'),
 *         port: config.get('REDIS_PORT'),
 *       }),
 *       inject: [ConfigService],
 *     },
 *     ConfigService,
 *   ],
 *   imports: [
 *     // 子模块需要使用 REDIS_CONFIG
 *     CacheModule.forRootAsync({
 *       useFactory: (redisConfig) => ({
 *         store: 'redis',
 *         ...redisConfig,
 *       }),
 *       inject: ['REDIS_CONFIG'],
 *       // 传入父模块的提供者
 *       provideInjectionTokensFrom: [
 *         // getInjectionProviders 会找出 REDIS_CONFIG 需要的所有依赖
 *         // 包括 ConfigService
 *       ],
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example 处理可选依赖
 * ```typescript
 * const providers: Provider[] = [
 *   LoggerService,
 *   {
 *     provide: 'HANDLER',
 *     useFactory: (logger?: LoggerService) => new Handler(logger),
 *     inject: [{ token: LoggerService, optional: true }],  // 可选依赖
 *   },
 * ];
 *
 * const needed = getInjectionProviders(providers, ['HANDLER']);
 * // 返回: [HANDLER, LoggerService]
 * // 可选依赖也会被正确解析
 * ```
 *
 * @example 防止循环依赖
 * ```typescript
 * const providers: Provider[] = [
 *   {
 *     provide: 'A',
 *     useFactory: (b) => ({ b }),
 *     inject: ['B'],
 *   },
 *   {
 *     provide: 'B',
 *     useFactory: (a) => ({ a }),
 *     inject: ['A'],  // 循环依赖
 *   },
 * ];
 *
 * // 函数内部会检查 !result.includes(p)
 * // 防止同一提供者被重复添加，避免无限循环
 * const needed = getInjectionProviders(providers, ['A']);
 * // 返回: [A, B]（每个只出现一次）
 * ```
 */
export function getInjectionProviders(
  providers: Provider[],
  tokens: FactoryProvider['inject'],
): Provider[] {
  const result: Provider[] = [];
  let search: InjectionToken[] = tokens!.map(mapInjectToTokens);

  while (search.length > 0) {
    // 在提供者列表中查找匹配当前搜索令牌的提供者
    const match = (providers ?? []).filter(
      p =>
        !result.includes(p) && // 防止循环依赖和重复添加
        (search.includes(p as any) || search.includes((p as any)?.provide)),
    );

    result.push(...match);

    // 提取匹配提供者的依赖项，作为下一轮搜索目标
    search = match
      .filter(p => (p as any)?.inject)
      .flatMap(p => (p as FactoryProvider).inject!)
      .map(mapInjectToTokens);
  }

  return result;
}
