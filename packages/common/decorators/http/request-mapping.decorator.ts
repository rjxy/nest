/**
 * @fileoverview HTTP 请求映射装饰器
 *
 * 本文件包含所有 HTTP 方法装饰器，用于将控制器方法映射到特定的 HTTP 路由。
 * 这些装饰器是 RESTful API 开发的基础。
 *
 * 核心概念:
 * - 路由（Route）: URL 路径与处理器方法的映射
 * - HTTP 方法: GET、POST、PUT、DELETE、PATCH 等
 * - 路由参数: 支持动态路由（如 /users/:id）
 *
 * HTTP 方法语义（RESTful 约定）:
 * - GET: 获取资源（幂等、安全）
 * - POST: 创建资源
 * - PUT: 完整更新资源（幂等）
 * - PATCH: 部分更新资源
 * - DELETE: 删除资源（幂等）
 * - OPTIONS: 获取允许的 HTTP 方法
 * - HEAD: 类似 GET，但不返回响应体
 *
 * 元数据存储:
 * - PATH_METADATA: 存储路由路径
 * - METHOD_METADATA: 存储 HTTP 方法类型
 */

import { METHOD_METADATA, PATH_METADATA } from '../../constants';
import { RequestMethod } from '../../enums/request-method.enum';

/**
 * RequestMapping 装饰器的元数据接口
 *
 * @example
 * ```typescript
 * const metadata: RequestMappingMetadata = {
 *   path: 'users',
 *   method: RequestMethod.GET,
 * };
 * ```
 */
export interface RequestMappingMetadata {
  /**
   * 路由路径，可以是字符串或字符串数组
   * 支持动态参数（如 ':id'）和通配符（如 '*'）
   */
  path?: string | string[];

  /**
   * HTTP 请求方法
   */
  method?: RequestMethod;
}

/**
 * 默认元数据配置
 * 路径为根路径 '/'，方法为 GET
 */
const defaultMetadata = {
  [PATH_METADATA]: '/',
  [METHOD_METADATA]: RequestMethod.GET,
};

/**
 * @RequestMapping() 装饰器
 *
 * 通用的请求映射装饰器，可以指定任意 HTTP 方法和路径。
 * 通常建议使用语义化的专用装饰器（如 @Get()、@Post()）。
 *
 * @param metadata 路由元数据配置
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * // 直接使用 RequestMapping
 * @Controller('users')
 * export class UsersController {
 *   @RequestMapping({ path: 'all', method: RequestMethod.GET })
 *   findAll() {
 *     return [];
 *   }
 *
 *   @RequestMapping({ path: ['create', 'new'], method: RequestMethod.POST })
 *   create() {
 *     // 两个路径都会映射到这个方法
 *   }
 * }
 * ```
 */
export const RequestMapping = (
  metadata: RequestMappingMetadata = defaultMetadata,
): MethodDecorator => {
  // 获取路径，如果未指定或为空则使用默认值 '/'
  const pathMetadata = metadata[PATH_METADATA];
  const path = pathMetadata && pathMetadata.length ? pathMetadata : '/';

  // 获取 HTTP 方法，默认为 GET
  const requestMethod = metadata[METHOD_METADATA] || RequestMethod.GET;

  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 将路径存储到方法的元数据
    Reflect.defineMetadata(PATH_METADATA, path, descriptor.value);

    // 将 HTTP 方法存储到方法的元数据
    Reflect.defineMetadata(METHOD_METADATA, requestMethod, descriptor.value);

    return descriptor;
  };
};

/**
 * 创建特定 HTTP 方法的装饰器工厂
 *
 * 这是一个高阶函数，接收 HTTP 方法类型，返回对应的装饰器工厂函数。
 * 用于生成 @Get()、@Post() 等语义化装饰器。
 *
 * @param method HTTP 请求方法
 * @returns 装饰器工厂函数
 */
const createMappingDecorator =
  (method: RequestMethod) =>
  (path?: string | string[]): MethodDecorator => {
    return RequestMapping({
      [PATH_METADATA]: path,
      [METHOD_METADATA]: method,
    });
  };

/**
 * @Post() 装饰器
 *
 * 将方法映射为 HTTP POST 请求处理器。
 * POST 方法通常用于创建新资源。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // POST /users
 *   @Post()
 *   create(@Body() createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // POST /users/batch
 *   @Post('batch')
 *   createMany(@Body() users: CreateUserDto[]) {
 *     return this.usersService.createMany(users);
 *   }
 *
 *   // POST /users/upload 和 POST /users/import
 *   @Post(['upload', 'import'])
 *   import(@Body() data: any) {
 *     return this.usersService.import(data);
 *   }
 * }
 * ```
 */
export const Post = createMappingDecorator(RequestMethod.POST);

/**
 * @Get() 装饰器
 *
 * 将方法映射为 HTTP GET 请求处理器。
 * GET 方法用于获取资源，是幂等且安全的操作。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // GET /users - 获取所有用户
 *   @Get()
 *   findAll(@Query() query: FindUsersDto) {
 *     return this.usersService.findAll(query);
 *   }
 *
 *   // GET /users/:id - 根据 ID 获取用户
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     return this.usersService.findOne(id);
 *   }
 *
 *   // GET /users/:userId/posts/:postId - 嵌套路由参数
 *   @Get(':userId/posts/:postId')
 *   findUserPost(
 *     @Param('userId') userId: string,
 *     @Param('postId') postId: string,
 *   ) {
 *     return this.postsService.findOne(userId, postId);
 *   }
 *
 *   // GET /users/search/* - 通配符路由
 *   @Get('search/*')
 *   search() {
 *     return { message: 'Search endpoint' };
 *   }
 * }
 * ```
 */
export const Get = createMappingDecorator(RequestMethod.GET);

/**
 * @Delete() 装饰器
 *
 * 将方法映射为 HTTP DELETE 请求处理器。
 * DELETE 方法用于删除资源，是幂等操作。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // DELETE /users/:id - 删除指定用户
 *   @Delete(':id')
 *   @HttpCode(204)  // 删除成功通常返回 204 No Content
 *   remove(@Param('id') id: string) {
 *     return this.usersService.remove(id);
 *   }
 *
 *   // DELETE /users - 批量删除
 *   @Delete()
 *   removeMany(@Body() ids: string[]) {
 *     return this.usersService.removeMany(ids);
 *   }
 * }
 * ```
 */
export const Delete = createMappingDecorator(RequestMethod.DELETE);

/**
 * @Put() 装饰器
 *
 * 将方法映射为 HTTP PUT 请求处理器。
 * PUT 方法用于完整替换资源，是幂等操作。
 *
 * PUT vs PATCH:
 * - PUT: 需要提供资源的完整表示，替换整个资源
 * - PATCH: 只需提供需要修改的字段，部分更新
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // PUT /users/:id - 完整更新用户
 *   @Put(':id')
 *   update(
 *     @Param('id') id: string,
 *     @Body() updateUserDto: UpdateUserDto,
 *   ) {
 *     return this.usersService.update(id, updateUserDto);
 *   }
 * }
 * ```
 */
export const Put = createMappingDecorator(RequestMethod.PUT);

/**
 * @Patch() 装饰器
 *
 * 将方法映射为 HTTP PATCH 请求处理器。
 * PATCH 方法用于部分更新资源。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // PATCH /users/:id - 部分更新用户
 *   @Patch(':id')
 *   partialUpdate(
 *     @Param('id') id: string,
 *     @Body() patchUserDto: Partial<UpdateUserDto>,
 *   ) {
 *     return this.usersService.patch(id, patchUserDto);
 *   }
 *
 *   // PATCH /users/:id/status - 仅更新状态
 *   @Patch(':id/status')
 *   updateStatus(
 *     @Param('id') id: string,
 *     @Body('status') status: string,
 *   ) {
 *     return this.usersService.updateStatus(id, status);
 *   }
 * }
 * ```
 */
export const Patch = createMappingDecorator(RequestMethod.PATCH);

/**
 * @Options() 装饰器
 *
 * 将方法映射为 HTTP OPTIONS 请求处理器。
 * OPTIONS 方法用于获取目标资源支持的通信选项，常用于 CORS 预检请求。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('users')
 * export class UsersController {
 *   // OPTIONS /users - 返回允许的方法
 *   @Options()
 *   options() {
 *     return {
 *       methods: ['GET', 'POST', 'PUT', 'DELETE'],
 *     };
 *   }
 * }
 * ```
 */
export const Options = createMappingDecorator(RequestMethod.OPTIONS);

/**
 * @Head() 装饰器
 *
 * 将方法映射为 HTTP HEAD 请求处理器。
 * HEAD 方法与 GET 相同，但不返回响应体，只返回头信息。
 * 常用于检查资源是否存在或获取资源元信息。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('files')
 * export class FilesController {
 *   // HEAD /files/:id - 检查文件是否存在
 *   @Head(':id')
 *   checkExists(@Param('id') id: string, @Res() res: Response) {
 *     const exists = this.filesService.exists(id);
 *     if (exists) {
 *       res.setHeader('Content-Length', '1024');
 *       res.status(200).end();
 *     } else {
 *       res.status(404).end();
 *     }
 *   }
 * }
 * ```
 */
export const Head = createMappingDecorator(RequestMethod.HEAD);

/**
 * @All() 装饰器
 *
 * 将方法映射为所有 HTTP 方法的请求处理器。
 * 无论请求使用什么 HTTP 方法，都会路由到此处理器。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('proxy')
 * export class ProxyController {
 *   // 所有 /proxy/* 的请求都会被转发
 *   @All('*')
 *   proxy(@Req() req: Request, @Res() res: Response) {
 *     // 代理逻辑
 *   }
 * }
 * ```
 */
export const All = createMappingDecorator(RequestMethod.ALL);

/**
 * @Search() 装饰器
 *
 * 将方法映射为 HTTP SEARCH 请求处理器。
 * SEARCH 是一个非标准 HTTP 方法，用于复杂查询场景。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('documents')
 * export class DocumentsController {
 *   @Search()
 *   search(@Body() searchQuery: SearchQueryDto) {
 *     return this.documentsService.search(searchQuery);
 *   }
 * }
 * ```
 */
export const Search = createMappingDecorator(RequestMethod.SEARCH);

/**
 * @Propfind() 装饰器
 *
 * 将方法映射为 WebDAV PROPFIND 请求处理器。
 * PROPFIND 用于获取资源的属性信息。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Propfind = createMappingDecorator(RequestMethod.PROPFIND);

/**
 * @Proppatch() 装饰器
 *
 * 将方法映射为 WebDAV PROPPATCH 请求处理器。
 * PROPPATCH 用于修改资源的属性。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Proppatch = createMappingDecorator(RequestMethod.PROPPATCH);

/**
 * @Mkcol() 装饰器
 *
 * 将方法映射为 WebDAV MKCOL 请求处理器。
 * MKCOL 用于创建集合（类似文件夹）。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Mkcol = createMappingDecorator(RequestMethod.MKCOL);

/**
 * @Copy() 装饰器
 *
 * 将方法映射为 WebDAV COPY 请求处理器。
 * COPY 用于复制资源。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Copy = createMappingDecorator(RequestMethod.COPY);

/**
 * @Move() 装饰器
 *
 * 将方法映射为 WebDAV MOVE 请求处理器。
 * MOVE 用于移动或重命名资源。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Move = createMappingDecorator(RequestMethod.MOVE);

/**
 * @Lock() 装饰器
 *
 * 将方法映射为 WebDAV LOCK 请求处理器。
 * LOCK 用于锁定资源以防止并发修改。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Lock = createMappingDecorator(RequestMethod.LOCK);

/**
 * @Unlock() 装饰器
 *
 * 将方法映射为 WebDAV UNLOCK 请求处理器。
 * UNLOCK 用于解除资源的锁定。
 *
 * @param path 路由路径（可选，默认为 ''）
 * @returns MethodDecorator 方法装饰器
 */
export const Unlock = createMappingDecorator(RequestMethod.UNLOCK);
