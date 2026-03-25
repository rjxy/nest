/**
 * 入口点接口定义
 *
 * 本文件定义了应用程序入口点（Entrypoint）的数据结构。入口点是外部请求
 * 进入应用程序的访问点，主要包括：
 * - HTTP 路由（GET /users、POST /users 等）
 * - WebSocket 网关
 * - 微服务消息处理器
 * - 中间件入口
 *
 * 入口点在依赖关系图中的作用：
 * - 展示应用程序对外暴露的所有接口
 * - 帮助理解请求如何路由到具体的处理方法
 * - 在 DevTools 中可视化 API 结构
 *
 * @example
 * ```typescript
 * import { Entrypoint, HttpEntrypointMetadata } from './entrypoint.interface';
 *
 * // HTTP GET 入口点
 * const getUsers: Entrypoint<HttpEntrypointMetadata> = {
 *   id: 'user-controller_findAll',
 *   type: 'http',
 *   methodName: 'findAll',
 *   className: 'UserController',
 *   classNodeId: 'user-controller-node-id',
 *   metadata: {
 *     key: 'GET /users',
 *     path: '/users',
 *     requestMethod: 'GET'
 *   }
 * };
 *
 * // 带版本控制的 HTTP 入口点
 * const getUserV2: Entrypoint<HttpEntrypointMetadata> = {
 *   id: 'user-controller_findOne',
 *   type: 'http',
 *   methodName: 'findOne',
 *   className: 'UserController',
 *   classNodeId: 'user-controller-node-id',
 *   metadata: {
 *     key: 'GET /users/:id',
 *     path: '/users/:id',
 *     requestMethod: 'GET',
 *     methodVersion: '2',
 *     controllerVersion: '1'
 *   }
 * };
 * ```
 */
import { RequestMethod } from '@nestjs/common';
import { VersionValue } from '@nestjs/common/interfaces';

/**
 * HTTP 入口点元数据
 *
 * 描述 HTTP 路由的详细信息，包括路径、方法和版本。
 *
 * @example
 * ```typescript
 * // 对应以下控制器方法：
 * @Controller('users')
 * @Version('1')
 * class UserController {
 *   @Get(':id')
 *   @Version('2')
 *   findOne(@Param('id') id: string) {
 *     return this.userService.findOne(id);
 *   }
 * }
 *
 * // 生成的元数据：
 * const metadata: HttpEntrypointMetadata = {
 *   path: '/users/:id',
 *   requestMethod: 'GET',
 *   methodVersion: '2',
 *   controllerVersion: '1'
 * };
 * ```
 */
export type HttpEntrypointMetadata = {
  /** 路由路径（不包含全局前缀） */
  path: string;

  /**
   * HTTP 请求方法
   * 使用 RequestMethod 枚举的键名
   */
  requestMethod: keyof typeof RequestMethod;

  /**
   * 方法级别的版本号
   * 通过 @Version() 装饰器在方法上设置
   */
  methodVersion?: VersionValue;

  /**
   * 控制器级别的版本号
   * 通过 @Version() 装饰器在控制器类上设置
   */
  controllerVersion?: VersionValue;
};

/**
 * 中间件入口点元数据
 *
 * 描述中间件的路由信息。
 *
 * @example
 * ```typescript
 * // 对应以下中间件配置：
 * consumer
 *   .apply(LoggerMiddleware)
 *   .forRoutes({ path: 'users', method: RequestMethod.GET });
 *
 * // 生成的元数据：
 * const metadata: MiddlewareEntrypointMetadata = {
 *   path: '/users',
 *   requestMethod: 'GET',
 *   version: undefined
 * };
 * ```
 */
export type MiddlewareEntrypointMetadata = {
  /** 中间件应用的路径 */
  path: string;

  /** 中间件应用的 HTTP 方法 */
  requestMethod: keyof typeof RequestMethod;

  /** 版本号（如果有） */
  version?: VersionValue;
};

/**
 * 入口点类型
 *
 * 泛型 T 表示入口点的元数据类型，可以是：
 * - HttpEntrypointMetadata: HTTP 路由入口点
 * - MiddlewareEntrypointMetadata: 中间件入口点
 * - 其他自定义类型
 *
 * @example
 * ```typescript
 * // 创建 HTTP 入口点
 * const httpEntry: Entrypoint<HttpEntrypointMetadata> = {
 *   type: 'http',
 *   methodName: 'create',
 *   className: 'UserController',
 *   classNodeId: 'controller-123',
 *   metadata: {
 *     key: 'POST /users',
 *     path: '/users',
 *     requestMethod: 'POST'
 *   }
 * };
 *
 * // 创建 WebSocket 入口点
 * interface WsEntrypointMetadata {
 *   event: string;
 * }
 *
 * const wsEntry: Entrypoint<WsEntrypointMetadata> = {
 *   type: 'ws',
 *   methodName: 'handleMessage',
 *   className: 'ChatGateway',
 *   classNodeId: 'gateway-456',
 *   metadata: {
 *     key: 'message',
 *     event: 'message'
 *   }
 * };
 * ```
 */
export type Entrypoint<T> = {
  /**
   * 入口点唯一标识
   * 通常由 classNodeId 和 methodName 组合生成
   */
  id?: string;

  /**
   * 入口点类型
   * 常见值：'http', 'ws', 'rpc', 'middleware'
   */
  type: string;

  /**
   * 处理方法名称
   * 控制器或网关中的方法名
   */
  methodName: string;

  /**
   * 处理类名称
   * 控制器或网关的类名
   */
  className: string;

  /**
   * 类节点 ID
   * 该入口点所属类在依赖图中的节点 ID
   */
  classNodeId: string;

  /**
   * 入口点元数据
   * key 字段是必需的，用于唯一标识入口点
   * 其他字段根据类型 T 决定
   */
  metadata: { key: string } & T;
};
