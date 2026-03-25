/**
 * 前向引用工具
 *
 * 该模块提供了解决循环依赖的 `forwardRef` 函数。
 * 在 NestJS 的依赖注入系统中，当两个或多个类相互依赖时，
 * 可能会因为 JavaScript/TypeScript 的模块加载顺序而导致问题。
 * `forwardRef` 通过延迟引用解析来解决这个问题。
 *
 * @module forward-ref.util
 *
 * @description
 * 循环依赖问题说明:
 * 当类 A 依赖类 B，同时类 B 也依赖类 A 时，由于模块加载顺序，
 * 其中一个类在被引用时可能还未被定义（undefined）。
 *
 * forwardRef 的工作原理:
 * 1. 接收一个返回类引用的函数
 * 2. 将该函数包装在 ForwardReference 对象中
 * 3. NestJS 的依赖注入容器会在适当时机调用该函数获取实际的类引用
 *
 * @example 解决服务间的循环依赖
 * ```typescript
 * // cats.service.ts
 * import { Injectable, forwardRef, Inject } from '@nestjs/common';
 * import { DogsService } from './dogs.service';
 *
 * @Injectable()
 * export class CatsService {
 *   constructor(
 *     @Inject(forwardRef(() => DogsService))
 *     private dogsService: DogsService,
 *   ) {}
 *
 *   getCatFriends() {
 *     return this.dogsService.getDogsByOwner('cat-lover');
 *   }
 * }
 *
 * // dogs.service.ts
 * import { Injectable, forwardRef, Inject } from '@nestjs/common';
 * import { CatsService } from './cats.service';
 *
 * @Injectable()
 * export class DogsService {
 *   constructor(
 *     @Inject(forwardRef(() => CatsService))
 *     private catsService: CatsService,
 *   ) {}
 *
 *   getDogFriends() {
 *     return this.catsService.getCatsByOwner('dog-lover');
 *   }
 * }
 * ```
 *
 * @example 解决模块间的循环依赖
 * ```typescript
 * // cats.module.ts
 * import { Module, forwardRef } from '@nestjs/common';
 * import { DogsModule } from './dogs.module';
 * import { CatsService } from './cats.service';
 *
 * @Module({
 *   imports: [forwardRef(() => DogsModule)],
 *   providers: [CatsService],
 *   exports: [CatsService],
 * })
 * export class CatsModule {}
 *
 * // dogs.module.ts
 * import { Module, forwardRef } from '@nestjs/common';
 * import { CatsModule } from './cats.module';
 * import { DogsService } from './dogs.service';
 *
 * @Module({
 *   imports: [forwardRef(() => CatsModule)],
 *   providers: [DogsService],
 *   exports: [DogsService],
 * })
 * export class DogsModule {}
 * ```
 *
 * @example 与自定义提供者结合使用
 * ```typescript
 * import { Module, forwardRef } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'ASYNC_CONNECTION',
 *       useFactory: async (configService: ConfigService) => {
 *         return createConnection(configService.get('DATABASE_URL'));
 *       },
 *       inject: [forwardRef(() => ConfigService)],
 *     },
 *   ],
 * })
 * export class DatabaseModule {}
 * ```
 *
 * @see {@link https://docs.nestjs.com/fundamentals/circular-dependency} - NestJS 循环依赖文档
 */
import { ForwardReference } from '../interfaces/modules/forward-reference.interface';

/**
 * 创建前向引用
 *
 * 该函数接收一个返回类/值的函数，并将其包装为 ForwardReference 对象。
 * 这允许 NestJS 的依赖注入系统延迟解析引用，从而解决循环依赖问题。
 *
 * @publicApi
 *
 * @param fn - 一个无参函数，返回要引用的类或值
 * @returns ForwardReference 对象，包含用于延迟解析的 forwardRef 函数
 *
 * @example 基本用法
 * ```typescript
 * import { forwardRef, Inject } from '@nestjs/common';
 *
 * @Injectable()
 * export class ServiceA {
 *   constructor(
 *     @Inject(forwardRef(() => ServiceB))
 *     private serviceB: ServiceB,
 *   ) {}
 * }
 * ```
 *
 * @example 在模块导入中使用
 * ```typescript
 * @Module({
 *   imports: [
 *     forwardRef(() => OtherModule),
 *   ],
 * })
 * export class MyModule {}
 * ```
 *
 * @example 返回值结构
 * ```typescript
 * const ref = forwardRef(() => MyClass);
 * // ref = { forwardRef: () => MyClass }
 *
 * // NestJS 内部会这样使用:
 * const actualClass = ref.forwardRef();
 * // actualClass = MyClass
 * ```
 */
export const forwardRef = (fn: () => any): ForwardReference => ({
  forwardRef: fn,
});
