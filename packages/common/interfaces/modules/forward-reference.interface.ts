/**
 * 前向引用接口定义
 *
 * @description
 * 前向引用（Forward Reference）用于解决 TypeScript 中的循环依赖问题。
 * 当两个类相互依赖时，由于 JavaScript 的执行顺序，可能会导致其中一个类在被引用时还未定义。
 * `forwardRef()` 函数返回的对象实现此接口，允许 NestJS 延迟解析依赖关系。
 *
 * 循环依赖常见于以下场景：
 * - 两个服务相互调用对方的方法
 * - 两个模块相互导入
 * - 父子关系的实体相互引用
 *
 * @usageNotes
 *
 * ### 服务之间的循环依赖
 *
 * ```typescript
 * import { Injectable, Inject, forwardRef } from '@nestjs/common';
 *
 * // user.service.ts
 * @Injectable()
 * export class UserService {
 *   constructor(
 *     // 使用 forwardRef 解决循环依赖
 *     @Inject(forwardRef(() => OrderService))
 *     private orderService: OrderService,
 *   ) {}
 *
 *   async getUserOrders(userId: string) {
 *     return this.orderService.getOrdersByUser(userId);
 *   }
 * }
 *
 * // order.service.ts
 * @Injectable()
 * export class OrderService {
 *   constructor(
 *     @Inject(forwardRef(() => UserService))
 *     private userService: UserService,
 *   ) {}
 *
 *   async getOrdersByUser(userId: string) {
 *     const user = await this.userService.findById(userId);
 *     // ... 获取订单逻辑
 *   }
 * }
 * ```
 *
 * ### 模块之间的循环依赖
 *
 * ```typescript
 * import { Module, forwardRef } from '@nestjs/common';
 * import { UserModule } from './user/user.module';
 * import { OrderModule } from './order/order.module';
 *
 * // user.module.ts
 * @Module({
 *   imports: [forwardRef(() => OrderModule)],
 *   providers: [UserService],
 *   exports: [UserService],
 * })
 * export class UserModule {}
 *
 * // order.module.ts
 * @Module({
 *   imports: [forwardRef(() => UserModule)],
 *   providers: [OrderService],
 *   exports: [OrderService],
 * })
 * export class OrderModule {}
 * ```
 *
 * ### forwardRef 函数的实现原理
 *
 * ```typescript
 * // forwardRef 函数的简化实现
 * function forwardRef<T>(fn: () => T): ForwardReference<T> {
 *   return {
 *     forwardRef: fn,
 *   };
 * }
 *
 * // NestJS 在解析依赖时会检查是否存在 forwardRef 属性
 * // 如果存在，则调用该函数获取实际的类引用
 * ```
 *
 * ### 注意事项
 *
 * ```typescript
 * // 1. 尽量避免循环依赖，它通常是设计问题的信号
 * // 2. 如果必须使用循环依赖，确保双方都使用 forwardRef
 * // 3. 考虑使用事件驱动或中间服务来打破循环依赖
 *
 * // 更好的设计方案示例 - 使用事件
 * @Injectable()
 * export class UserService {
 *   constructor(private eventEmitter: EventEmitter2) {}
 *
 *   async deleteUser(userId: string) {
 *     // 删除用户后发出事件，而不是直接调用 OrderService
 *     this.eventEmitter.emit('user.deleted', { userId });
 *   }
 * }
 *
 * @Injectable()
 * export class OrderService {
 *   @OnEvent('user.deleted')
 *   handleUserDeleted(payload: { userId: string }) {
 *     // 处理用户删除后的订单清理
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/circular-dependency
 *
 * @publicApi
 */
export interface ForwardReference<T = any> {
  /**
   * 前向引用的目标
   *
   * @description
   * 存储一个返回目标类或模块的函数引用。
   * 在依赖注入系统解析时，会调用此函数获取实际的类引用。
   * 这种延迟求值的方式可以避免在类定义之前访问它。
   *
   * @example
   * ```typescript
   * import { forwardRef } from '@nestjs/common';
   *
   * // forwardRef 返回的对象结构
   * const ref: ForwardReference = forwardRef(() => MyService);
   * // ref = { forwardRef: () => MyService }
   *
   * // 解析时获取实际引用
   * const actualClass = ref.forwardRef(); // MyService
   * ```
   */
  forwardRef: T;
}
