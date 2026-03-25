/**
 * @fileoverview Dependencies 依赖声明装饰器
 *
 * @Dependencies() 装饰器用于在原生 JavaScript 中显式声明类的依赖项。
 * 由于 JavaScript 缺少 TypeScript 的类型系统，NestJS 无法自动推断构造函数参数类型，
 * 因此需要使用此装饰器手动声明依赖。
 *
 * 核心概念:
 * - TypeScript 元数据: TypeScript 编译器会自动生成 design:paramtypes 元数据
 * - JavaScript 兼容: 原生 JavaScript 无法生成类型元数据
 * - 显式依赖声明: 手动告诉 IoC 容器需要注入哪些依赖
 *
 * 使用场景:
 * - 纯 JavaScript 项目中使用 NestJS
 * - 不使用 TypeScript 装饰器元数据的场景
 * - 需要显式控制依赖注入顺序的场景
 *
 * 元数据存储:
 * - PARAMTYPES_METADATA: 存储构造函数参数类型，IoC 容器用于依赖解析
 */

import { PARAMTYPES_METADATA } from '../../constants';

/**
 * 数组扁平化工具函数
 *
 * 递归地将嵌套数组扁平化为一维数组。
 * 主要用于处理 Dependencies 装饰器中可能传入的嵌套依赖数组。
 *
 * @param arr 可能包含嵌套的数组
 * @returns 扁平化后的一维数组
 *
 * @example
 * ```typescript
 * flatten([1, [2, 3], [[4, 5]]])
 * // 结果: [1, 2, 3, 4, 5]
 *
 * flatten([ServiceA, [ServiceB, ServiceC]])
 * // 结果: [ServiceA, ServiceB, ServiceC]
 * ```
 */
export function flatten<T extends Array<unknown> = any>(
  arr: T,
): T extends Array<infer R> ? R : never {
  // 使用 concat 展开一层嵌套
  const flat = ([] as any[]).concat(...arr);

  // 如果仍然包含数组，递归处理；否则返回结果
  return flat.some(Array.isArray)
    ? flatten(flat)
    : (flat as T extends Array<infer R> ? R : never);
}

/**
 * @Dependencies() 装饰器
 *
 * 为类设置构造函数依赖项。
 * 在原生 JavaScript 中必须使用此装饰器来声明依赖，因为 JavaScript
 * 不支持 TypeScript 的类型元数据自动生成。
 *
 * 工作原理:
 * 1. 接收依赖项数组（可以是类、token 或嵌套数组）
 * 2. 扁平化依赖数组
 * 3. 将依赖项存储到 PARAMTYPES_METADATA 元数据
 * 4. IoC 容器读取此元数据进行依赖解析
 *
 * @param dependencies 依赖项列表（类引用或注入 token）
 * @returns ClassDecorator 类装饰器
 *
 * @example
 * ```javascript
 * // 场景1: 基本用法 - 声明服务依赖
 *
 * // 在 JavaScript 中定义服务
 * const { Injectable, Dependencies } = require('@nestjs/common');
 *
 * @Injectable()
 * class DatabaseService {
 *   query(sql) {
 *     return { sql };
 *   }
 * }
 *
 * @Injectable()
 * @Dependencies(DatabaseService)  // 声明依赖 DatabaseService
 * class UserService {
 *   constructor(databaseService) {
 *     this.databaseService = databaseService;
 *   }
 *
 *   findAll() {
 *     return this.databaseService.query('SELECT * FROM users');
 *   }
 * }
 * ```
 *
 * @example
 * ```javascript
 * // 场景2: 多个依赖
 *
 * @Injectable()
 * @Dependencies(DatabaseService, CacheService, LoggerService)
 * class ProductService {
 *   constructor(database, cache, logger) {
 *     this.database = database;
 *     this.cache = cache;
 *     this.logger = logger;
 *   }
 * }
 * ```
 *
 * @example
 * ```javascript
 * // 场景3: 使用字符串 Token
 *
 * // 模块配置
 * @Module({
 *   providers: [
 *     {
 *       provide: 'CONFIG_OPTIONS',
 *       useValue: { apiKey: 'xxx' },
 *     },
 *   ],
 * })
 * class AppModule {}
 *
 * // 使用字符串 Token 作为依赖
 * @Injectable()
 * @Dependencies('CONFIG_OPTIONS')
 * class ConfigService {
 *   constructor(options) {
 *     this.options = options;
 *   }
 * }
 * ```
 *
 * @example
 * ```javascript
 * // 场景4: 控制器中的依赖
 *
 * const { Controller, Dependencies, Get } = require('@nestjs/common');
 *
 * @Controller('cats')
 * @Dependencies(CatsService)
 * class CatsController {
 *   constructor(catsService) {
 *     this.catsService = catsService;
 *   }
 *
 *   @Get()
 *   findAll() {
 *     return this.catsService.findAll();
 *   }
 * }
 * ```
 *
 * @example
 * ```javascript
 * // 场景5: 嵌套数组（会被自动扁平化）
 *
 * const commonDeps = [LoggerService, ConfigService];
 *
 * @Injectable()
 * @Dependencies(commonDeps, DatabaseService)  // 等同于 (LoggerService, ConfigService, DatabaseService)
 * class MyService {
 *   constructor(logger, config, database) {
 *     // ...
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: TypeScript vs JavaScript 对比
 *
 * // TypeScript - 自动推断（不需要 @Dependencies）
 * @Injectable()
 * class UserService {
 *   constructor(
 *     private readonly dbService: DatabaseService,  // 自动推断类型
 *     private readonly cacheService: CacheService,
 *   ) {}
 * }
 *
 * // JavaScript - 需要显式声明
 * @Injectable()
 * @Dependencies(DatabaseService, CacheService)
 * class UserService {
 *   constructor(dbService, cacheService) {
 *     this.dbService = dbService;
 *     this.cacheService = cacheService;
 *   }
 * }
 * ```
 */
export const Dependencies = (
  ...dependencies: Array<unknown>
): ClassDecorator => {
  // 扁平化依赖数组，处理可能的嵌套情况
  const flattenDeps = flatten(dependencies);

  return (target: object) => {
    // 将依赖项存储到 PARAMTYPES_METADATA 元数据
    // IoC 容器在实例化时会读取此元数据进行依赖注入
    Reflect.defineMetadata(PARAMTYPES_METADATA, flattenDeps, target);
  };
};
