/**
 * 增强器元数据缓存条目接口
 *
 * 本文件定义了增强器（Enhancer）元数据的缓存结构。增强器是 NestJS 中用于
 * 横切关注点的组件，包括：
 * - Guards（守卫）：用于权限验证
 * - Interceptors（拦截器）：用于请求/响应转换
 * - Pipes（管道）：用于数据验证和转换
 * - Filters（过滤器）：用于异常处理
 *
 * 为什么需要缓存？
 * 在构建依赖关系图时，增强器的依赖边需要等所有类节点都创建完成后才能插入，
 * 因此需要先将增强器信息缓存起来，待后续统一处理。
 *
 * @example
 * ```typescript
 * import { EnhancerMetadataCacheEntry } from './enhancer-metadata-cache-entry.interface';
 *
 * // 守卫增强器缓存条目示例
 * const guardEntry: EnhancerMetadataCacheEntry = {
 *   moduleToken: 'UserModule',
 *   classRef: UserController,
 *   methodKey: 'findOne',
 *   enhancerInstanceWrapper: authGuardWrapper,
 *   subtype: EnhancerSubtype.GUARD
 * };
 *
 * // 类级别拦截器缓存条目
 * const interceptorEntry: EnhancerMetadataCacheEntry = {
 *   moduleToken: 'UserModule',
 *   classRef: UserController,
 *   methodKey: undefined,  // undefined 表示类级别
 *   enhancerInstanceWrapper: loggingInterceptorWrapper,
 *   subtype: EnhancerSubtype.INTERCEPTOR
 * };
 *
 * // 非托管增强器（直接实例化，不通过 DI）
 * const filterEntry: EnhancerMetadataCacheEntry = {
 *   moduleToken: 'UserModule',
 *   classRef: UserController,
 *   methodKey: 'findAll',
 *   enhancerRef: new HttpExceptionFilter(),  // 直接实例
 *   subtype: EnhancerSubtype.FILTER
 * };
 * ```
 */
import { Type } from '@nestjs/common';
import { EnhancerSubtype } from '@nestjs/common/constants';
import { InstanceWrapper } from '../../injector/instance-wrapper';

/**
 * 增强器元数据缓存条目
 *
 * 用于临时存储增强器的元数据信息，直到所有类节点创建完成后
 * 再统一处理增强器相关的依赖边。
 */
export interface EnhancerMetadataCacheEntry {
  /**
   * 目标节点 ID
   * 增强器所附加的目标节点的唯一标识
   */
  targetNodeId?: string;

  /**
   * 模块令牌
   * 增强器所在模块的唯一标识（通常是模块类名）
   */
  moduleToken: string;

  /**
   * 类引用
   * 使用该增强器的控制器或提供者的类引用
   *
   * @example
   * ```typescript
   * // 如果增强器应用于 UserController
   * classRef: UserController
   * ```
   */
  classRef: Type;

  /**
   * 方法键
   * 增强器应用的方法名称
   * - 如果是方法级别增强器，则为方法名
   * - 如果是类级别增强器，则为 undefined
   *
   * @example
   * ```typescript
   * // 方法级别
   * @Get(':id')
   * @UseGuards(AuthGuard)
   * findOne(@Param('id') id: string) {}
   * // methodKey: 'findOne'
   *
   * // 类级别
   * @Controller()
   * @UseGuards(AuthGuard)
   * class UserController {}
   * // methodKey: undefined
   * ```
   */
  methodKey: string | undefined;

  /**
   * 增强器引用（非托管实例）
   * 当增强器是直接实例化而不是通过依赖注入时使用
   *
   * @example
   * ```typescript
   * // 直接传递实例
   * @UseFilters(new HttpExceptionFilter())
   * // enhancerRef: HttpExceptionFilter 实例
   * ```
   */
  enhancerRef?: unknown;

  /**
   * 增强器实例包装器（托管实例）
   * 当增强器通过依赖注入管理时使用
   *
   * @example
   * ```typescript
   * // 通过类引用（DI 管理）
   * @UseGuards(AuthGuard)
   * // enhancerInstanceWrapper: AuthGuard 的 InstanceWrapper
   * ```
   */
  enhancerInstanceWrapper?: InstanceWrapper;

  /**
   * 增强器子类型
   * 指定增强器的具体类型
   *
   * @example
   * ```typescript
   * // EnhancerSubtype 枚举值：
   * // - GUARD: 守卫
   * // - INTERCEPTOR: 拦截器
   * // - PIPE: 管道
   * // - FILTER: 过滤器
   * ```
   */
  subtype: EnhancerSubtype;
}
