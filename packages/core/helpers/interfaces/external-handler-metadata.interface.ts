import { ContextId } from '../../injector';
import { ParamProperties } from '../context-utils';

/**
 * 带元类型的参数属性类型
 *
 * 扩展 ParamProperties，添加可选的 metatype 属性。
 * metatype 是 TypeScript 编译时的类型信息，用于管道的类型验证和转换。
 *
 * @template T - 元类型的类型参数
 */
type ParamPropertiesWithMetatype<T = any> = ParamProperties & { metatype?: T };

/**
 * 外部处理器元数据接口
 *
 * 描述外部处理器（如微服务、WebSocket、GraphQL 解析器等）的元数据信息。
 * 这些元数据用于在请求处理过程中正确解析和传递参数。
 *
 * @example
 * ```typescript
 * // 外部处理器元数据示例
 * const metadata: ExternalHandlerMetadata = {
 *   argsLength: 2,
 *   paramtypes: [String, CreateUserDto],
 *   getParamsMetadata: (moduleKey, contextId) => [
 *     {
 *       index: 0,
 *       type: 'body',
 *       data: undefined,
 *       pipes: [],
 *       extractValue: (data) => data,
 *       metatype: CreateUserDto,
 *     },
 *   ],
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 在 ExternalContextCreator 中使用
 * const handlerMetadata = externalContextCreator.getMetadata(
 *   resolver,
 *   'getUser',
 *   GRAPHQL_ARGS_METADATA,
 *   graphqlParamsFactory,
 *   'graphql',
 * );
 *
 * // 使用元数据创建参数
 * const paramsMetadata = handlerMetadata.getParamsMetadata(
 *   moduleKey,
 *   contextId,
 *   inquirerId,
 * );
 *
 * // 解析每个参数
 * for (const param of paramsMetadata) {
 *   const value = param.extractValue(...args);
 *   // 应用管道转换
 *   const transformedValue = await pipesConsumer.apply(
 *     value,
 *     { metatype: param.metatype, type: param.type, data: param.data },
 *     param.pipes,
 *   );
 *   resolvedArgs[param.index] = transformedValue;
 * }
 * ```
 */
export interface ExternalHandlerMetadata {
  /**
   * 处理器方法的参数数量
   *
   * 用于创建正确大小的参数数组。
   *
   * @example
   * ```typescript
   * // 对于方法 getUser(id: string, name: string)
   * argsLength = 2
   * ```
   */
  argsLength: number;

  /**
   * 参数类型数组
   *
   * 通过 TypeScript 反射获取的参数类型信息。
   * 用于类型验证和转换。
   *
   * @example
   * ```typescript
   * // 对于方法 createUser(dto: CreateUserDto)
   * paramtypes = [CreateUserDto]
   * ```
   */
  paramtypes: any[];

  /**
   * 获取参数元数据的函数
   *
   * 返回用于提取和处理各个参数的详细信息。
   *
   * @param moduleKey - 模块的唯一标识键
   * @param contextId - 上下文ID（用于请求作用域）
   * @param inquirerId - 查询者ID（用于追踪依赖链）
   * @returns 带元类型的参数属性数组
   *
   * @example
   * ```typescript
   * const paramsMetadata = metadata.getParamsMetadata(
   *   'UserModule_abc123',
   *   contextId,
   *   inquirerId,
   * );
   *
   * // paramsMetadata = [
   * //   {
   * //     index: 0,
   * //     type: RouteParamtypes.BODY,
   * //     data: undefined,
   * //     pipes: [ValidationPipe],
   * //     extractValue: fn,
   * //     metatype: CreateUserDto,
   * //   },
   * // ]
   * ```
   */
  getParamsMetadata: (
    moduleKey: string,
    contextId?: ContextId,
    inquirerId?: string,
  ) => ParamPropertiesWithMetatype[];
}
