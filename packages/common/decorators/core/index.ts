/**
 * @fileoverview Core 装饰器模块索引
 *
 * 本文件导出 NestJS 核心装饰器，这些装饰器是构建 NestJS 应用的基础。
 *
 * 装饰器分类:
 *
 * 1. 依赖注入相关:
 *    - @Injectable(): 标记类为可注入的 Provider
 *    - @Inject(): 显式指定注入的 token
 *    - @Optional(): 标记依赖为可选
 *    - @Dependencies(): JavaScript 中声明依赖
 *
 * 2. 控制器相关:
 *    - @Controller(): 标记类为控制器
 *    - @Bind(): JavaScript 中绑定参数装饰器
 *
 * 3. 异常处理:
 *    - @Catch(): 标记类为异常过滤器
 *    - @UseFilters(): 应用异常过滤器
 *
 * 4. 管道、守卫、拦截器:
 *    - @UseGuards(): 应用守卫
 *    - @UseInterceptors(): 应用拦截器
 *    - @UsePipes(): 应用管道
 *
 * 5. 元数据:
 *    - @SetMetadata(): 设置自定义元数据
 *
 * 6. 工具:
 *    - applyDecorators(): 组合多个装饰器
 *    - @Version(): API 版本控制
 *
 * 请求处理顺序:
 * ```
 * 中间件 -> 守卫 -> 拦截器(前) -> 管道 -> 控制器方法 -> 拦截器(后) -> 异常过滤器
 * ```
 */

// 参数绑定装饰器（JavaScript 兼容）
export * from './bind.decorator';

// 异常捕获装饰器
export * from './catch.decorator';

// 控制器装饰器
export * from './controller.decorator';

// 依赖声明装饰器（JavaScript 兼容）
export * from './dependencies.decorator';

// 异常过滤器装饰器
export * from './exception-filters.decorator';

// 依赖注入装饰器
export * from './inject.decorator';

// 可注入装饰器
export * from './injectable.decorator';

// 可选依赖装饰器
export * from './optional.decorator';

// 元数据设置装饰器
export * from './set-metadata.decorator';

// 守卫装饰器
export * from './use-guards.decorator';

// 拦截器装饰器
export * from './use-interceptors.decorator';

// 管道装饰器
export * from './use-pipes.decorator';

// 装饰器组合工具
export * from './apply-decorators';

// API 版本装饰器
export * from './version.decorator';
