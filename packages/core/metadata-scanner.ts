/**
 * NestJS 元数据扫描器
 *
 * MetadataScanner 是 NestJS 框架的核心工具类，用于扫描类原型链上的所有方法名称。
 * 这在框架内部被广泛使用，特别是在：
 *
 * - 路由发现：扫描控制器类中的所有路由处理方法
 * - 装饰器处理：查找带有特定装饰器的方法
 * - 生命周期钩子：发现 onModuleInit、onModuleDestroy 等生命周期方法
 * - 事件处理：扫描 WebSocket 网关中的消息处理方法
 *
 * @example
 * ```typescript
 * import { MetadataScanner } from '@nestjs/core';
 *
 * // 创建扫描器实例
 * const scanner = new MetadataScanner();
 *
 * // 定义一个示例类
 * class UserController {
 *   findAll() {}
 *   findOne() {}
 *   create() {}
 *   update() {}
 *   remove() {}
 * }
 *
 * // 获取所有方法名
 * const methodNames = scanner.getAllMethodNames(UserController.prototype);
 * console.log(methodNames);
 * // 输出: ['findAll', 'findOne', 'create', 'update', 'remove']
 * ```
 *
 * @example
 * ```typescript
 * // 配合反射 API 使用，获取带有特定装饰器的方法
 * import { MetadataScanner, Reflector } from '@nestjs/core';
 *
 * const scanner = new MetadataScanner();
 * const reflector = new Reflector();
 *
 * class EventGateway {
 *   @SubscribeMessage('message')
 *   handleMessage() {}
 *
 *   @SubscribeMessage('join')
 *   handleJoin() {}
 *
 *   privateHelper() {}
 * }
 *
 * // 扫描所有方法并过滤出带有 @SubscribeMessage 的方法
 * const methods = scanner.getAllMethodNames(EventGateway.prototype);
 * const eventHandlers = methods.filter(method => {
 *   const metadata = reflector.get('message', EventGateway.prototype[method]);
 *   return metadata !== undefined;
 * });
 * ```
 *
 * @module MetadataScanner
 */
import { Injectable } from '@nestjs/common/interfaces/injectable.interface';
import {
  isConstructor,
  isFunction,
  isNil,
} from '@nestjs/common/utils/shared.utils';

/**
 * 元数据扫描器类
 *
 * 负责遍历类原型链并提取所有可用的方法名称。
 * 扫描器会自动过滤掉：
 * - 构造函数
 * - getter/setter 属性
 * - 非函数类型的属性
 * - Object.prototype 上的方法
 *
 * 该类内部使用缓存机制来优化性能，对于相同的原型对象，只会扫描一次。
 *
 * @example
 * ```typescript
 * const scanner = new MetadataScanner();
 *
 * // 支持继承链扫描
 * class BaseController {
 *   baseMethod() {}
 * }
 *
 * class UserController extends BaseController {
 *   findAll() {}
 *   findOne() {}
 * }
 *
 * const methods = scanner.getAllMethodNames(UserController.prototype);
 * // 输出: ['findAll', 'findOne', 'baseMethod']
 * // 注意：会包含父类的方法
 * ```
 */
export class MetadataScanner {
  /**
   * 已扫描原型的缓存
   *
   * 使用 Map 结构缓存已经扫描过的原型对象及其方法名数组，
   * 避免重复扫描同一个原型，提高性能。
   */
  private readonly cachedScannedPrototypes: Map<object, string[]> = new Map();

  /**
   * 从原型扫描方法并应用回调
   *
   * @deprecated 此方法已废弃，请使用 {@link getAllMethodNames} 代替
   *
   * @param instance - 类实例
   * @param prototype - 类原型对象
   * @param callback - 对每个方法名执行的回调函数
   * @returns 回调函数的返回值数组
   *
   * @example
   * ```typescript
   * // 已废弃的用法
   * const results = scanner.scanFromPrototype(
   *   controller,
   *   Object.getPrototypeOf(controller),
   *   (methodName) => {
   *     // 处理每个方法
   *     return { name: methodName };
   *   }
   * );
   *
   * // 推荐的新用法
   * const methodNames = scanner.getAllMethodNames(Object.getPrototypeOf(controller));
   * const results = methodNames.map(methodName => ({ name: methodName }));
   * ```
   */
  public scanFromPrototype<T extends Injectable, R = any>(
    instance: T,
    prototype: object | null,
    callback: (name: string) => R,
  ): R[] {
    if (!prototype) {
      return [];
    }

    const visitedNames = new Map<string, boolean>();
    const result: R[] = [];

    do {
      for (const property of Object.getOwnPropertyNames(prototype)) {
        if (visitedNames.has(property)) {
          continue;
        }

        visitedNames.set(property, true);

        // 获取属性描述符以检查是否为 getter/setter
        // 参考: https://github.com/nestjs/nest/pull/10821#issuecomment-1411916533
        const descriptor = Object.getOwnPropertyDescriptor(
          prototype,
          property,
        )!;

        // 跳过 getter/setter、构造函数和非函数属性
        if (
          descriptor.set ||
          descriptor.get ||
          isConstructor(property) ||
          !isFunction(prototype[property])
        ) {
          continue;
        }

        const value = callback(property);

        if (isNil(value)) {
          continue;
        }

        result.push(value);
      }
    } while (
      (prototype = Reflect.getPrototypeOf(prototype)) &&
      prototype !== Object.prototype
    );

    return result;
  }

  /**
   * 获取所有过滤后的方法名（生成器版本）
   *
   * @deprecated 此方法已废弃，请使用 {@link getAllMethodNames} 代替
   *
   * @param prototype - 类原型对象
   * @yields 方法名字符串
   */
  public *getAllFilteredMethodNames(
    prototype: object,
  ): IterableIterator<string> {
    yield* this.getAllMethodNames(prototype);
  }

  /**
   * 获取原型链上的所有方法名
   *
   * 这是获取类方法名的推荐方法。它会：
   * 1. 遍历整个原型链（直到 Object.prototype）
   * 2. 过滤掉构造函数、getter/setter 和非函数属性
   * 3. 缓存结果以提高后续调用的性能
   *
   * @param prototype - 类原型对象，通常通过 Object.getPrototypeOf(instance) 获取
   * @returns 方法名字符串数组
   *
   * @example
   * ```typescript
   * const scanner = new MetadataScanner();
   *
   * // 获取控制器的所有方法
   * const methodNames = scanner.getAllMethodNames(UserController.prototype);
   *
   * // 配合装饰器元数据使用
   * methodNames.forEach(methodName => {
   *   const routePath = Reflect.getMetadata('path', UserController.prototype, methodName);
   *   const httpMethod = Reflect.getMetadata('method', UserController.prototype, methodName);
   *   if (routePath && httpMethod) {
   *     console.log(`${httpMethod.toUpperCase()} ${routePath} -> ${methodName}`);
   *   }
   * });
   * ```
   *
   * @example
   * ```typescript
   * // 处理带有继承的类
   * class BaseService {
   *   log() { console.log('log'); }
   * }
   *
   * class UserService extends BaseService {
   *   findAll() { return []; }
   *   findOne(id: number) { return {}; }
   * }
   *
   * const methods = scanner.getAllMethodNames(UserService.prototype);
   * // 返回: ['findAll', 'findOne', 'log']
   * ```
   */
  public getAllMethodNames(prototype: object | null): string[] {
    // 如果原型为空，返回空数组
    if (!prototype) {
      return [];
    }

    // 检查缓存，如果已经扫描过则直接返回缓存结果
    if (this.cachedScannedPrototypes.has(prototype)) {
      return this.cachedScannedPrototypes.get(prototype)!;
    }

    // 用于记录已访问的属性名，避免重复
    const visitedNames = new Map<string, boolean>();
    const result: string[] = [];

    // 先将结果数组存入缓存（这是引用，后续push会自动更新）
    this.cachedScannedPrototypes.set(prototype, result);

    // 遍历原型链
    do {
      // 获取当前原型的所有自有属性名
      for (const property of Object.getOwnPropertyNames(prototype)) {
        // 跳过已访问的属性
        if (visitedNames.has(property)) {
          continue;
        }

        visitedNames.set(property, true);

        // 获取属性描述符
        // 参考: https://github.com/nestjs/nest/pull/10821#issuecomment-1411916533
        const descriptor = Object.getOwnPropertyDescriptor(prototype, property);

        // 过滤条件：
        // 1. 跳过 getter/setter（descriptor.set 或 descriptor.get 存在）
        // 2. 跳过构造函数（property === 'constructor'）
        // 3. 跳过非函数属性
        if (
          descriptor!.set ||
          descriptor!.get ||
          isConstructor(property) ||
          !isFunction(prototype[property])
        ) {
          continue;
        }

        result.push(property);
      }
    } while (
      // 继续遍历原型链，直到到达 Object.prototype
      (prototype = Reflect.getPrototypeOf(prototype)) &&
      prototype !== Object.prototype
    );

    return result;
  }
}
