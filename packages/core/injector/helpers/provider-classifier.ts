/**
 * 提供者分类器模块
 *
 * 该模块提供了用于识别不同类型提供者的工具函数。
 * NestJS 支持多种提供者类型：ClassProvider、ValueProvider、FactoryProvider。
 *
 * 提供者类型说明：
 * - ClassProvider: 使用 useClass 指定实现类
 * - ValueProvider: 使用 useValue 提供静态值
 * - FactoryProvider: 使用 useFactory 提供工厂函数
 *
 * @example
 * ```typescript
 * import { isClassProvider, isValueProvider, isFactoryProvider } from './provider-classifier';
 *
 * const providers: Provider[] = [
 *   { provide: 'CONFIG', useValue: { debug: true } },
 *   { provide: 'LOGGER', useClass: ConsoleLogger },
 *   { provide: 'DB', useFactory: () => createConnection() }
 * ];
 *
 * providers.forEach(provider => {
 *   if (isValueProvider(provider)) {
 *     console.log('Value provider:', provider.useValue);
 *   } else if (isClassProvider(provider)) {
 *     console.log('Class provider:', provider.useClass.name);
 *   } else if (isFactoryProvider(provider)) {
 *     console.log('Factory provider');
 *   }
 * });
 * ```
 *
 * @module
 */

import {
  ClassProvider,
  FactoryProvider,
  Provider,
  ValueProvider,
} from '@nestjs/common';
import { isUndefined } from '@nestjs/common/utils/shared.utils';

/**
 * 判断是否为类提供者
 *
 * 类提供者使用 useClass 属性指定要实例化的类。
 *
 * @template T - 提供者类型
 * @param provider - 提供者定义
 * @returns 是否为类提供者
 *
 * @example
 * ```typescript
 * // 类提供者示例
 * const provider: ClassProvider = {
 *   provide: 'Logger',
 *   useClass: FileLogger
 * };
 *
 * if (isClassProvider(provider)) {
 *   const instance = new provider.useClass();
 * }
 *
 * // 带作用域的类提供者
 * const scopedProvider: ClassProvider = {
 *   provide: UserService,
 *   useClass: UserServiceImpl,
 *   scope: Scope.REQUEST
 * };
 * ```
 */
export function isClassProvider<T = any>(
  provider: Provider,
): provider is ClassProvider<T> {
  return Boolean((provider as ClassProvider<T>)?.useClass);
}

/**
 * 判断是否为值提供者
 *
 * 值提供者使用 useValue 属性直接提供一个值。
 *
 * @template T - 提供者类型
 * @param provider - 提供者定义
 * @returns 是否为值提供者
 *
 * @example
 * ```typescript
 * // 值提供者示例
 * const configProvider: ValueProvider = {
 *   provide: 'CONFIG',
 *   useValue: {
 *     apiUrl: 'https://api.example.com',
 *     timeout: 5000
 *   }
 * };
 *
 * if (isValueProvider(configProvider)) {
 *   console.log(configProvider.useValue);
 * }
 *
 * // 异步值提供者
 * const asyncProvider: ValueProvider = {
 *   provide: 'ASYNC_CONFIG',
 *   useValue: Promise.resolve({ loaded: true })
 * };
 * ```
 */
export function isValueProvider<T = any>(
  provider: Provider,
): provider is ValueProvider<T> {
  const providerValue = (provider as ValueProvider)?.useValue;
  return !isUndefined(providerValue);
}

/**
 * 判断是否为工厂提供者
 *
 * 工厂提供者使用 useFactory 属性提供一个工厂函数。
 *
 * @template T - 提供者类型
 * @param provider - 提供者定义
 * @returns 是否为工厂提供者
 *
 * @example
 * ```typescript
 * // 简单工厂提供者
 * const factoryProvider: FactoryProvider = {
 *   provide: 'CONNECTION',
 *   useFactory: () => createConnection()
 * };
 *
 * // 带依赖注入的工厂提供者
 * const complexProvider: FactoryProvider = {
 *   provide: 'DATABASE',
 *   useFactory: async (config: ConfigService) => {
 *     const connection = await createConnection(config.get('database'));
 *     return connection;
 *   },
 *   inject: [ConfigService]
 * };
 *
 * if (isFactoryProvider(complexProvider)) {
 *   // 使用工厂函数创建实例
 *   const instance = await complexProvider.useFactory(configService);
 * }
 * ```
 */
export function isFactoryProvider<T = any>(
  provider: Provider,
): provider is FactoryProvider<T> {
  return Boolean((provider as FactoryProvider).useFactory);
}
