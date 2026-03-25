/**
 * 额外信息接口定义
 *
 * 本文件定义了依赖关系图中的"额外信息"（Extras）结构，主要用于记录
 * 全局增强器的信息。全局增强器有两种注册方式，对应两种不同的数据结构：
 *
 * 1. 已附加增强器（Attached Enhancers）
 *    - 通过依赖注入令牌注册：APP_GUARD、APP_INTERCEPTOR、APP_PIPE、APP_FILTER
 *    - 这些增强器在依赖图中有对应的节点
 *
 * 2. 孤立增强器（Orphaned Enhancers）
 *    - 通过 app 实例方法注册：useGlobalGuards()、useGlobalInterceptors() 等
 *    - 这些增强器不在依赖图的节点中
 *
 * @example
 * ```typescript
 * // 已附加增强器的注册方式（有 DI 节点）
 * @Module({
 *   providers: [
 *     { provide: APP_GUARD, useClass: AuthGuard },
 *     { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor }
 *   ]
 * })
 * export class AppModule {}
 *
 * // 孤立增强器的注册方式（无 DI 节点）
 * const app = await NestFactory.create(AppModule);
 * app.useGlobalGuards(new AuthGuard());
 * app.useGlobalPipes(new ValidationPipe());
 * ```
 */
import { EnhancerSubtype } from '@nestjs/common/constants';

/**
 * 已附加增强器定义
 *
 * 通过 APP_PIPE、APP_GUARD、APP_INTERCEPTOR、APP_FILTER 令牌注册的全局增强器。
 * 这些增强器由依赖注入容器管理，在图中有对应的节点。
 *
 * @example
 * ```typescript
 * // 注册方式
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_GUARD,
 *       useClass: AuthGuard,
 *     },
 *   ],
 * })
 * export class AppModule {}
 *
 * // 对应的 AttachedEnhancerDefinition
 * const attached: AttachedEnhancerDefinition = {
 *   nodeId: 'auth-guard-instance-id'
 * };
 * ```
 */
export interface AttachedEnhancerDefinition {
  /**
   * 增强器在依赖图中的节点 ID
   * 通过此 ID 可以在图中找到对应的节点，查看其依赖关系
   */
  nodeId: string;
}

/**
 * 孤立增强器定义
 *
 * 通过 app.useGlobalPipes()、app.useGlobalGuards()、app.useGlobalInterceptors()、
 * app.useGlobalFilters() 方法注册的全局增强器。
 * 这些增强器不由依赖注入容器管理，在图中没有对应的节点。
 *
 * @example
 * ```typescript
 * // 注册方式
 * const app = await NestFactory.create(AppModule);
 * app.useGlobalGuards(new RolesGuard());
 * app.useGlobalPipes(new ValidationPipe({ transform: true }));
 *
 * // 对应的 OrphanedEnhancerDefinition
 * const orphanedGuard: OrphanedEnhancerDefinition = {
 *   subtype: EnhancerSubtype.GUARD,
 *   ref: 'RolesGuard'  // 或增强器实例本身
 * };
 *
 * const orphanedPipe: OrphanedEnhancerDefinition = {
 *   subtype: EnhancerSubtype.PIPE,
 *   ref: 'ValidationPipe'
 * };
 * ```
 */
export interface OrphanedEnhancerDefinition {
  /**
   * 增强器子类型
   * 指定这是哪种类型的增强器
   *
   * @example
   * ```typescript
   * // EnhancerSubtype 枚举：
   * // - GUARD: 守卫
   * // - INTERCEPTOR: 拦截器
   * // - PIPE: 管道
   * // - FILTER: 过滤器
   * ```
   */
  subtype: EnhancerSubtype;

  /**
   * 增强器引用
   * 可以是增强器实例本身，或者其类名字符串
   *
   * 在序列化时通常会转换为类名字符串
   */
  ref: unknown;
}

/**
 * 额外信息接口
 *
 * 包含依赖关系图中不属于常规节点和边的额外信息，
 * 主要是全局增强器的记录。
 *
 * @example
 * ```typescript
 * // 完整的 Extras 结构示例
 * const extras: Extras = {
 *   orphanedEnhancers: [
 *     { subtype: EnhancerSubtype.GUARD, ref: 'AuthGuard' },
 *     { subtype: EnhancerSubtype.PIPE, ref: 'ValidationPipe' }
 *   ],
 *   attachedEnhancers: [
 *     { nodeId: 'logging-interceptor-1' },
 *     { nodeId: 'exception-filter-1' }
 *   ]
 * };
 *
 * // 在序列化图中的位置
 * const graphJson = {
 *   nodes: { ... },
 *   edges: { ... },
 *   entrypoints: { ... },
 *   extras: extras  // 额外信息在这里
 * };
 * ```
 */
export interface Extras {
  /**
   * 孤立增强器列表
   * 通过 app.useGlobalXxx() 方法注册的全局增强器
   */
  orphanedEnhancers: Array<OrphanedEnhancerDefinition>;

  /**
   * 已附加增强器列表
   * 通过 APP_XXX 令牌注册的全局增强器
   */
  attachedEnhancers: Array<AttachedEnhancerDefinition>;
}
