/**
 * @fileoverview Controller 控制器装饰器
 *
 * 控制器是 NestJS MVC 架构中的核心组件，负责处理传入的 HTTP 请求并返回响应。
 * 每个控制器可以包含多个路由处理器（handler），对应不同的 HTTP 方法和路径。
 *
 * 核心概念:
 * - 路由前缀（Path Prefix）: 控制器级别的路由前缀，会自动拼接到方法路由之前
 * - 主机过滤（Host）: 可以限制控制器只响应特定主机的请求
 * - 版本控制（Version）: 支持 API 版本管理
 * - 作用域（Scope）: 控制器实例的生命周期管理
 *
 * 元数据存储:
 * - CONTROLLER_WATERMARK: 标记该类是一个控制器
 * - PATH_METADATA: 存储路由路径前缀
 * - HOST_METADATA: 存储主机过滤规则
 * - SCOPE_OPTIONS_METADATA: 存储作用域配置
 * - VERSION_METADATA: 存储版本信息
 */

import {
  CONTROLLER_WATERMARK,
  HOST_METADATA,
  PATH_METADATA,
  SCOPE_OPTIONS_METADATA,
  VERSION_METADATA,
} from '../../constants';
import { ScopeOptions, VersionOptions } from '../../interfaces';
import { isString, isUndefined } from '../../utils/shared.utils';

/**
 * Controller 装饰器的配置选项接口
 *
 * 继承自 ScopeOptions（作用域配置）和 VersionOptions（版本配置）
 *
 * @example
 * ```typescript
 * // 完整配置示例
 * @Controller({
 *   path: 'users',
 *   host: 'admin.example.com',
 *   scope: Scope.REQUEST,
 *   version: '1',
 * })
 * export class UsersController {}
 * ```
 */
export interface ControllerOptions extends ScopeOptions, VersionOptions {
  /**
   * 路由路径前缀
   *
   * 该前缀会自动添加到控制器内所有路由方法的路径之前。
   * 支持字符串或字符串数组（多路径映射）。
   *
   * 仅适用于 HTTP 应用，不适用于微服务。
   *
   * @example
   * ```typescript
   * // 单一路径
   * @Controller({ path: 'users' })
   * // 生成路由: GET /users, POST /users, etc.
   *
   * // 多路径映射
   * @Controller({ path: ['users', 'members'] })
   * // 生成路由: GET /users, GET /members (两个路径都有效)
   * ```
   */
  path?: string | string[];

  /**
   * HTTP 请求主机过滤器
   *
   * 配置后，控制器内的方法只会响应匹配的主机请求。
   * 支持字符串、正则表达式或数组。
   *
   * 使用场景:
   * - 多租户应用（不同子域名对应不同功能）
   * - API 网关路由
   * - 多站点部署
   *
   * @example
   * ```typescript
   * // 只响应 admin 子域名
   * @Controller({ host: 'admin.example.com' })
   *
   * // 使用正则匹配多个子域名
   * @Controller({ host: /.*\.example\.com/ })
   *
   * // 使用数组匹配多个主机
   * @Controller({ host: ['admin.example.com', 'api.example.com'] })
   *
   * // 动态子域名（可在参数中获取）
   * @Controller({ host: ':tenant.example.com' })
   * class TenantController {
   *   @Get()
   *   getTenant(@HostParam('tenant') tenant: string) {
   *     return `当前租户: ${tenant}`;
   *   }
   * }
   * ```
   */
  host?: string | RegExp | Array<string | RegExp>;
}

/**
 * @Controller() 装饰器 - 无参数重载
 *
 * 将类标记为 NestJS 控制器，使用默认根路径 '/'
 *
 * @returns ClassDecorator 类装饰器
 *
 * @example
 * ```typescript
 * @Controller()
 * export class AppController {
 *   @Get()
 *   getHello(): string {
 *     return 'Hello World!';
 *   }
 * }
 * // 访问路径: GET /
 * ```
 */
export function Controller(): ClassDecorator;

/**
 * @Controller() 装饰器 - 路径前缀重载
 *
 * @param prefix 路由路径前缀，会添加到所有方法路由之前
 *
 * @example
 * ```typescript
 * @Controller('cats')
 * export class CatsController {
 *   @Get()
 *   findAll() { return []; }      // GET /cats
 *
 *   @Get(':id')
 *   findOne(@Param('id') id: string) { }  // GET /cats/:id
 *
 *   @Post()
 *   create(@Body() createCatDto: CreateCatDto) { }  // POST /cats
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 多路径映射
 * @Controller(['cats', 'kittens'])
 * export class CatsController {
 *   @Get()
 *   findAll() { return []; }
 *   // GET /cats 和 GET /kittens 都会响应
 * }
 * ```
 */
export function Controller(prefix: string | string[]): ClassDecorator;

/**
 * @Controller() 装饰器 - 完整配置对象重载
 *
 * @param options 控制器配置对象
 *
 * @example
 * ```typescript
 * // 完整配置示例
 * @Controller({
 *   path: 'admin/users',
 *   host: 'admin.example.com',
 *   scope: Scope.REQUEST,
 *   version: '2',
 * })
 * export class AdminUsersController {
 *   @Get()
 *   findAll() {
 *     // 只响应 admin.example.com 主机的 GET /v2/admin/users 请求
 *   }
 * }
 * ```
 */
export function Controller(options: ControllerOptions): ClassDecorator;

/**
 * @Controller() 装饰器实现
 *
 * 将一个类标记为 NestJS 控制器，该控制器可以接收传入的请求并产生响应。
 *
 * HTTP 控制器:
 * - 响应 HTTP 请求，返回 HTTP 响应
 * - 定义一组相关的路由处理器
 * - 通常对应一个资源（如 users、orders）
 *
 * 微服务控制器:
 * - 响应各种传输协议的请求和事件
 * - 支持 TCP、Redis、MQTT、gRPC、Kafka、RabbitMQ 等
 *
 * @param prefixOrOptions 路由前缀字符串/数组，或完整的配置对象
 * @returns ClassDecorator 类装饰器
 *
 * @example
 * ```typescript
 * // 完整的 CRUD 控制器示例
 * @Controller('users')
 * export class UsersController {
 *   constructor(private readonly usersService: UsersService) {}
 *
 *   // 查询所有用户 - GET /users
 *   @Get()
 *   findAll(): Promise<User[]> {
 *     return this.usersService.findAll();
 *   }
 *
 *   // 查询单个用户 - GET /users/:id
 *   @Get(':id')
 *   findOne(@Param('id') id: string): Promise<User> {
 *     return this.usersService.findOne(id);
 *   }
 *
 *   // 创建用户 - POST /users
 *   @Post()
 *   @HttpCode(201)
 *   create(@Body() createUserDto: CreateUserDto): Promise<User> {
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // 更新用户 - PUT /users/:id
 *   @Put(':id')
 *   update(
 *     @Param('id') id: string,
 *     @Body() updateUserDto: UpdateUserDto,
 *   ): Promise<User> {
 *     return this.usersService.update(id, updateUserDto);
 *   }
 *
 *   // 删除用户 - DELETE /users/:id
 *   @Delete(':id')
 *   @HttpCode(204)
 *   remove(@Param('id') id: string): Promise<void> {
 *     return this.usersService.remove(id);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // API 版本控制示例
 * @Controller({
 *   path: 'users',
 *   version: '1',
 * })
 * export class UsersV1Controller {
 *   @Get()
 *   findAll() {
 *     return { version: 1, data: [] };
 *   }
 * }
 *
 * @Controller({
 *   path: 'users',
 *   version: '2',
 * })
 * export class UsersV2Controller {
 *   @Get()
 *   findAll() {
 *     return { version: 2, data: [], pagination: {} };
 *   }
 * }
 * // GET /v1/users -> UsersV1Controller
 * // GET /v2/users -> UsersV2Controller
 * ```
 */
export function Controller(
  prefixOrOptions?: string | string[] | ControllerOptions,
): ClassDecorator {
  // 默认路径为根路径
  const defaultPath = '/';

  // 解析参数，提取 path、host、scopeOptions、versionOptions
  // 使用解构赋值处理三种不同的调用形式
  const [path, host, scopeOptions, versionOptions] = isUndefined(
    prefixOrOptions,
  )
    ? // 情况1: @Controller() - 无参数调用
      [defaultPath, undefined, undefined, undefined]
    : isString(prefixOrOptions) || Array.isArray(prefixOrOptions)
      ? // 情况2: @Controller('path') 或 @Controller(['path1', 'path2'])
        [prefixOrOptions, undefined, undefined, undefined]
      : // 情况3: @Controller({ path, host, scope, version })
        [
          prefixOrOptions.path || defaultPath,
          prefixOrOptions.host,
          { scope: prefixOrOptions.scope, durable: prefixOrOptions.durable },
          // 如果 version 是数组，去重处理
          Array.isArray(prefixOrOptions.version)
            ? Array.from(new Set(prefixOrOptions.version))
            : prefixOrOptions.version,
        ];

  // 返回类装饰器函数
  return (target: object) => {
    // 标记该类为控制器（WATERMARK 水印标记）
    // IoC 容器会识别这个标记来确定这是一个控制器
    Reflect.defineMetadata(CONTROLLER_WATERMARK, true, target);

    // 存储路由路径前缀
    // 路由解析器会读取这个元数据来构建完整的路由路径
    Reflect.defineMetadata(PATH_METADATA, path, target);

    // 存储主机过滤规则（可选）
    // 用于多租户或子域名路由场景
    Reflect.defineMetadata(HOST_METADATA, host, target);

    // 存储作用域选项（可选）
    // 决定控制器实例的生命周期（单例/请求/瞬态）
    Reflect.defineMetadata(SCOPE_OPTIONS_METADATA, scopeOptions, target);

    // 存储版本信息（可选）
    // 用于 API 版本管理
    Reflect.defineMetadata(VERSION_METADATA, versionOptions, target);
  };
}
