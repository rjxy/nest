/**
 * @fileoverview Bind 参数装饰器绑定工具
 *
 * @Bind() 装饰器用于在不支持参数装饰器的环境（如原生 JavaScript）中，
 * 将参数装饰器绑定到方法上。
 *
 * 核心概念:
 * - 参数装饰器（Parameter Decorator）: TypeScript 特有的装饰器类型，用于装饰函数参数
 * - JavaScript 兼容性: 原生 JavaScript 不支持参数装饰器语法
 * - 装饰器转换: 将参数装饰器转换为方法装饰器的形式使用
 *
 * 使用场景:
 * - 在纯 JavaScript 项目中使用 NestJS 参数装饰器
 * - 动态应用参数装饰器
 * - 在不支持 TypeScript 装饰器语法的环境中工作
 *
 * @example
 * ```typescript
 * // 场景1: 在原生 JavaScript 中使用参数装饰器
 *
 * // TypeScript 中的写法
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     return { id };
 *   }
 * }
 *
 * // 使用 @Bind() 的 JavaScript 等效写法
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id')
 *   @Bind(Param('id'))  // 将 Param 装饰器绑定到第一个参数
 *   findOne(id) {
 *     return { id };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 绑定多个参数装饰器
 *
 * // TypeScript 原生写法
 * @Post()
 * create(@Body() body, @Headers('authorization') auth) {
 *   // ...
 * }
 *
 * // 使用 @Bind() 的等效写法
 * @Post()
 * @Bind(Body(), Headers('authorization'))  // 按顺序绑定参数
 * create(body, auth) {
 *   // ...
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 完整的 JavaScript 控制器示例
 *
 * const { Controller, Get, Post, Body, Param, Bind } = require('@nestjs/common');
 *
 * @Controller('products')
 * class ProductsController {
 *   // GET /products - 获取所有产品
 *   @Get()
 *   findAll() {
 *     return [];
 *   }
 *
 *   // GET /products/:id - 根据 ID 获取产品
 *   @Get(':id')
 *   @Bind(Param('id'))
 *   findOne(id) {
 *     return { id, name: 'Product ' + id };
 *   }
 *
 *   // POST /products - 创建新产品
 *   @Post()
 *   @Bind(Body())
 *   create(createProductDto) {
 *     return { ...createProductDto, id: Date.now() };
 *   }
 *
 *   // GET /products/:category/:id - 多参数示例
 *   @Get(':category/:id')
 *   @Bind(Param('category'), Param('id'))
 *   findByCategory(category, id) {
 *     return { category, id };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 结合请求对象和查询参数
 *
 * @Get('search')
 * @Bind(Query(), Req())  // 按顺序: query 是第一个参数，req 是第二个
 * search(query, req) {
 *   console.log('Search query:', query);
 *   console.log('Request URL:', req.url);
 *   return { query };
 * }
 * ```
 */

/**
 * @Bind() 装饰器
 *
 * 将参数装饰器绑定到方法上。
 * 在不支持参数装饰器语法的 JavaScript 环境中非常有用。
 *
 * 工作原理:
 * 1. 接收一个或多个参数装饰器
 * 2. 返回一个方法装饰器
 * 3. 方法装饰器遍历参数装饰器，按索引依次应用到方法参数上
 *
 * 重要说明:
 * - 装饰器数组的顺序对应参数的顺序
 * - 第一个装饰器应用到第一个参数（index = 0）
 * - 第二个装饰器应用到第二个参数（index = 1）
 * - 以此类推
 *
 * @param decorators 一个或多个参数装饰器（如 Req(), Body(), Param() 等）
 * @returns MethodDecorator 方法装饰器
 *
 * @publicApi
 */
export function Bind(...decorators: any[]): MethodDecorator {
  return <T>(
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<T>,
  ) => {
    // 遍历所有传入的参数装饰器
    // index 对应参数的位置（0 表示第一个参数）
    decorators.forEach((fn, index) => fn(target, key, index));

    // 返回原始描述符，保持方法不变
    return descriptor;
  };
}
