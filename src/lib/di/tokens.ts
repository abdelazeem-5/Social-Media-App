export const TOKENS = {

    // Repositories
    UserRepository: Symbol("UserRepository"),
    PostRepository: Symbol("PostRepository"),
    CommentRepository: Symbol("CommentRepository"),
    AuthRepository: Symbol("AuthRepository"),
    BlockedListRepository: Symbol("BlockedList"),
    FriendListRepository: Symbol("FriendList"),
    FriendRequestRepository: Symbol("FriendRequest"),
    GroupRepository: Symbol("GroupRepository"),
    UserFollowRepository: Symbol("UserFollowRepository"),
    MessageRepository: Symbol("MessageRepository"),

    // Services
    AuthService: Symbol("AuthService"),
    UserService: Symbol("UserService"),
    PostService: Symbol("PostService"),
    CommentService: Symbol("CommentService"),
    MessageService: Symbol("MessageService"),



    // Controllers
    AuthController: Symbol("AuthController"),
    UserController: Symbol("UserController"),
    PostController: Symbol("PostController"),
    CommentController: Symbol("CommentController"),
    MessageController: Symbol("MessageController"),


    // Providers
    CloudProvider: Symbol("CloudProvider"),
    cacheProvider: Symbol("cacheProvider"),
    NodemailerProvider: Symbol("NodemailerProvider"),
    MailjetProvider: Symbol("MailjetProvider"),
    FirebaseProvider: Symbol("FirebaseProvider"),
};
