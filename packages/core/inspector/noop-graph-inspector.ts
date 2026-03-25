/**
 * 空操作图检查器
 *
 * NoopGraphInspector 是 GraphInspector 的空操作（No Operation）代理实现。
 * 当不需要实际的图检查功能时使用此对象，所有方法调用都会静默返回，不执行任何操作。
 *
 * 设计模式：
 * - 使用 Proxy 代理模式
 * - 所有属性访问都返回一个空函数 (noop)
 * - 避免条件判断，简化调用代码
 *
 * 使用场景：
 * - 生产环境中禁用图检查以提升性能
 * - DevTools 未启用时的默认检查器
 * - 单元测试中避免副作用
 *
 * @example
 * ```typescript
 * import { GraphInspector, NoopGraphInspector } from './inspector';
 *
 * // 根据配置选择使用真实检查器还是空操作检查器
 * const inspector = devToolsEnabled
 *   ? new GraphInspector(container)
 *   : NoopGraphInspector;
 *
 * // 无论使用哪个检查器，调用方式完全相同
 * inspector.inspectModules();  // 真实检查器会执行，Noop 检查器会忽略
 * inspector.registerPartial(error);  // 同上
 *
 * // 这种设计避免了到处写条件判断：
 * // 不需要这样写：
 * // if (devToolsEnabled) {
 * //   inspector.inspectModules();
 * // }
 *
 * // 直接调用即可：
 * inspector.inspectModules();
 * ```
 *
 * 实现原理：
 * ```typescript
 * // Proxy 拦截所有属性访问
 * const proxy = new Proxy(target, {
 *   get: () => noop  // 无论访问什么属性，都返回空函数
 * });
 *
 * // 因此：
 * proxy.anyMethod();      // 调用 noop，什么都不做
 * proxy.anotherMethod();  // 同样调用 noop
 * ```
 */
import { GraphInspector } from './graph-inspector';

/**
 * 空操作函数
 * 什么都不做，直接返回 undefined
 */
const noop = () => {};

/**
 * 空操作图检查器实例
 *
 * 使用 Proxy 包装 GraphInspector.prototype，
 * 拦截所有属性访问并返回空函数。
 *
 * @example
 * ```typescript
 * // 在 NestFactory 中的典型用法
 * class NestFactoryStatic {
 *   private inspector: GraphInspector;
 *
 *   async create(module: Type) {
 *     const container = new NestContainer();
 *
 *     // 根据配置决定是否启用图检查
 *     this.inspector = this.options.preview
 *       ? new GraphInspector(container)
 *       : NoopGraphInspector;
 *
 *     // 后续代码无需关心是否启用了检查
 *     await this.initialize(module);
 *     this.inspector.inspectModules();  // 统一调用
 *   }
 * }
 * ```
 */
export const NoopGraphInspector: GraphInspector = new Proxy(
  GraphInspector.prototype,
  {
    get: () => noop,
  },
);
