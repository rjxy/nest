/**
 * 抽象类类型接口
 *
 * 该接口用于表示抽象类的类型定义。与 `Type<T>` 接口不同，`Abstract<T>` 用于表示不能直接实例化的抽象类。
 * 在 NestJS 的依赖注入系统中，抽象类可以作为注入令牌使用，允许你基于抽象类进行编程而不是具体实现。
 *
 * @typeParam T - 抽象类原型的类型
 *
 * @remarks
 * 抽象类与普通类的区别在于：
 * - 抽象类不能被直接实例化
 * - 抽象类通常包含抽象方法，需要子类实现
 * - 抽象类可以包含具体实现的方法
 *
 * @example
 * ```typescript
 * // 定义一个抽象类
 * abstract class BaseLogger {
 *   abstract log(message: string): void;
 *
 *   info(message: string): void {
 *     this.log(`[INFO] ${message}`);
 *   }
 * }
 *
 * // 具体实现类
 * @Injectable()
 * class ConsoleLogger extends BaseLogger {
 *   log(message: string): void {
 *     console.log(message);
 *   }
 * }
 *
 * // 在模块中使用抽象类作为注入令牌
 * @Module({
 *   providers: [
 *     {
 *       provide: BaseLogger,  // 使用抽象类作为令牌
 *       useClass: ConsoleLogger,  // 实际使用的具体实现
 *     },
 *   ],
 *   exports: [BaseLogger],
 * })
 * export class LoggerModule {}
 *
 * // 在服务中注入
 * @Injectable()
 * class UserService {
 *   constructor(private readonly logger: BaseLogger) {}
 *
 *   createUser(name: string) {
 *     this.logger.info(`创建用户: ${name}`);
 *   }
 * }
 * ```
 *
 * @see Type - 用于表示可实例化的普通类类型
 * @publicApi
 */
export interface Abstract<T> extends Function {
  /**
   * 抽象类的原型对象
   * 通过原型可以访问抽象类定义的方法和属性
   */
  prototype: T;
}
