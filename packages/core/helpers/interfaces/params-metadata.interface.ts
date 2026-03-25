import { ParamData } from '@nestjs/common';

/**
 * 参数元数据记录类型
 *
 * 将参数索引映射到参数元数据的字典类型。
 * 用于存储控制器方法中所有参数装饰器的元数据。
 *
 * @example
 * ```typescript
 * // 对于方法：
 * // getUser(@Param('id') id: string, @Query('name') name: string)
 *
 * const paramsMetadata: ParamsMetadata = {
 *   0: { index: 0, data: 'id' },   // @Param('id')
 *   1: { index: 1, data: 'name' }, // @Query('name')
 * };
 * ```
 */
export type ParamsMetadata = Record<number, ParamMetadata>;

/**
 * 参数元数据接口
 *
 * 描述单个参数装饰器的元数据信息。
 *
 * @example
 * ```typescript
 * // @Param('id')
 * const paramMetadata: ParamMetadata = {
 *   index: 0,
 *   data: 'id',
 * };
 *
 * // @Body() - 没有指定属性名
 * const bodyMetadata: ParamMetadata = {
 *   index: 0,
 *   data: undefined,
 * };
 *
 * // @Query('page')
 * const queryMetadata: ParamMetadata = {
 *   index: 1,
 *   data: 'page',
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 在框架内部使用
 * function extractParamValue(
 *   request: Request,
 *   type: RouteParamtypes,
 *   metadata: ParamMetadata,
 * ): any {
 *   const { data } = metadata;
 *
 *   switch (type) {
 *     case RouteParamtypes.PARAM:
 *       return data ? request.params[data] : request.params;
 *     case RouteParamtypes.QUERY:
 *       return data ? request.query[data] : request.query;
 *     case RouteParamtypes.BODY:
 *       return data ? request.body[data] : request.body;
 *     default:
 *       return undefined;
 *   }
 * }
 * ```
 */
export interface ParamMetadata {
  /**
   * 参数在方法签名中的索引位置
   *
   * 从 0 开始计数。
   *
   * @example
   * ```typescript
   * // method(a: string, b: number, c: boolean)
   * // a 的 index = 0
   * // b 的 index = 1
   * // c 的 index = 2
   * ```
   */
  index: number;

  /**
   * 传递给参数装饰器的数据
   *
   * 通常是属性名或键名，用于从请求对象中提取特定属性。
   * 如果未指定，则提取整个对象。
   *
   * @example
   * ```typescript
   * // @Param('id') -> data = 'id'
   * // @Query('page') -> data = 'page'
   * // @Body() -> data = undefined (获取整个 body)
   * // @Body('user') -> data = 'user' (获取 body.user)
   * ```
   */
  data?: ParamData;
}
