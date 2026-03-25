/**
 * 中间件解析器模块
 *
 * MiddlewareResolver 负责解析中间件的依赖关系并创建实例。
 * 它是中间件系统与依赖注入系统之间的桥梁。
 *
 * 核心职责：
 * - 解析中间件类的依赖
 * - 创建中间件实例
 * - 处理中间件的作用域（单例、请求、瞬态）
 *
 * 工作流程：
 * ```
 * 模块配置完成 → MiddlewareResolver.resolveInstances() → Injector.loadMiddleware() → 中间件实例就绪
 * ```
 *
 * @module middleware/resolver
 */

import { InjectionToken } from '@nestjs/common';
import { Injector } from '../injector/injector';
import { InstanceWrapper } from '../injector/instance-wrapper';
import { Module } from '../injector/module';
import { MiddlewareContainer } from './container';

/**
 * 中间件解析器类
 *
 * 负责解析模块中所有中间件的依赖关系并创建实例。
 * 使用 Injector 来处理实际的依赖注入。
 *
 * @example
 * ```typescript
 * // 内部使用示例
 * const resolver = new MiddlewareResolver(middlewareContainer, injector);
 *
 * // 解析模块的所有中间件实例
 * await resolver.resolveInstances(moduleRef, 'CatsModule');
 * ```
 *
 * @example
 * ```typescript
 * // 中间件依赖注入示例
 *
 * @Injectable()
 * export class LoggerMiddleware implements NestMiddleware {
 *   // 依赖会被自动注入
 *   constructor(
 *     private readonly logService: LogService,
 *     private readonly configService: ConfigService,
 *   ) {}
 *
 *   use(req: Request, res: Response, next: NextFunction) {
 *     this.logService.log(`${req.method} ${req.url}`);
 *     next();
 *   }
 * }
 * ```
 */
export class MiddlewareResolver {
  /**
   * 构造函数
   *
   * @param middlewareContainer - 中间件容器，存储中间件实例包装器
   * @param injector - 依赖注入器，负责解析和注入依赖
   */
  constructor(
    private readonly middlewareContainer: MiddlewareContainer,
    private readonly injector: Injector,
  ) {}

  /**
   * 解析模块的所有中间件实例
   *
   * 获取模块的中间件集合，并行解析所有中间件的依赖关系。
   * 解析完成后，中间件实例会存储在对应的 InstanceWrapper 中。
   *
   * @param moduleRef - 模块引用
   * @param moduleName - 模块名称/标识符
   *
   * @example
   * ```typescript
   * // 解析过程
   * // 1. 获取模块的中间件 Map
   * // 2. 遍历每个中间件的 InstanceWrapper
   * // 3. 调用 injector 加载中间件实例
   *
   * await resolver.resolveInstances(catsModuleRef, 'CatsModule');
   * // 现在 CatsModule 的所有中间件实例都已创建并注入依赖
   * ```
   */
  public async resolveInstances(moduleRef: Module, moduleName: string) {
    const middlewareMap =
      this.middlewareContainer.getMiddlewareCollection(moduleName);

    /**
     * 解析单个中间件实例
     */
    const resolveInstance = async (wrapper: InstanceWrapper) =>
      this.resolveMiddlewareInstance(wrapper, middlewareMap, moduleRef);

    /**
     * 并行解析所有中间件
     * 使用 Promise.all 提高性能
     */
    await Promise.all([...middlewareMap.values()].map(resolveInstance));
  }

  /**
   * 解析单个中间件实例
   *
   * 委托给 Injector.loadMiddleware 来处理实际的实例化和依赖注入。
   *
   * @param wrapper - 中间件实例包装器
   * @param middlewareMap - 中间件映射表
   * @param moduleRef - 模块引用
   *
   * @example
   * ```typescript
   * // Injector.loadMiddleware 会：
   * // 1. 解析中间件的构造函数参数
   * // 2. 递归解析每个依赖
   * // 3. 创建中间件实例
   * // 4. 将实例存储到 wrapper.instance
   * ```
   */
  private async resolveMiddlewareInstance(
    wrapper: InstanceWrapper,
    middlewareMap: Map<InjectionToken, InstanceWrapper>,
    moduleRef: Module,
  ) {
    await this.injector.loadMiddleware(wrapper, middlewareMap, moduleRef);
  }
}
