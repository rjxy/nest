/**
 * REPL select() 函数实现
 *
 * 提供模块导航能力，允许用户选择特定模块的上下文，
 * 然后在该模块范围内获取 provider 实例。
 */

import type {
  DynamicModule,
  INestApplicationContext,
  Type,
} from '@nestjs/common';
import { ReplFunction } from '../repl-function';
import type { ReplFnDefinition } from '../repl.interfaces';

/**
 * SelectReplFn - REPL 模块选择函数
 *
 * 在模块树中导航，选择特定模块并返回其上下文。
 * 这对于访问非全局模块中的 provider 特别有用。
 *
 * 使用场景：
 * 1. 访问特定模块中的非导出 provider
 * 2. 在多个同名 provider 中选择特定模块的版本
 * 3. 模块隔离测试
 *
 * 模块结构示例：
 * ```typescript
 * @Module({
 *   providers: [InternalService],  // 未导出
 * })
 * class FeatureModule {}
 *
 * @Module({
 *   imports: [FeatureModule],
 * })
 * class AppModule {}
 * ```
 *
 * 使用示例：
 * ```
 * // 直接 get() 无法访问未导出的 provider
 * > get(InternalService)
 * Error: InternalService is not exported from FeatureModule
 *
 * // 使用 select() 先选择模块，再获取
 * > const featureCtx = select(FeatureModule)
 * > featureCtx.get(InternalService)
 * InternalService { ... }
 *
 * // 链式调用
 * > select(FeatureModule).get(InternalService).doSomething()
 *
 * // 配合动态模块使用
 * > const configModule = select(ConfigModule.forRoot({ ... }))
 * > configModule.get(ConfigService)
 * ConfigService { ... }
 *
 * > select.help
 * Allows navigating through the modules tree...
 * Interface: select(token: DynamicModule | ClassRef) => INestApplicationContext
 * ```
 *
 * 注意事项：
 * - select() 返回的是 INestApplicationContext，可以继续调用 get()、resolve() 等方法
 * - 适用于模块级别的依赖访问，不影响全局上下文
 */
export class SelectReplFn extends ReplFunction {
  /**
   * 函数元数据定义
   */
  public fnDefinition: ReplFnDefinition = {
    name: 'select',
    description:
      'Allows navigating through the modules tree, for example, to pull out a specific instance from the selected module.',
    signature: '(token: DynamicModule | ClassRef) => INestApplicationContext',
  };

  /**
   * 执行 select() 函数
   *
   * 调用应用上下文的 select() 方法获取指定模块的上下文。
   *
   * @param token - 模块引用，可以是：
   *   - 模块类引用（如 UsersModule）
   *   - 动态模块配置（如 ConfigModule.forRoot()）
   * @returns INestApplicationContext - 指定模块的应用上下文
   */
  action(token: DynamicModule | Type<unknown>): INestApplicationContext {
    return this.ctx.app.select(token);
  }
}
