export const TOKENS = {

    // Repositories
    UserRepository: Symbol("UserRepository"),
    PostRepository: Symbol("PostRepository"),
    CommentRepository: Symbol("CommentRepository"),
    BlockedListRepository: Symbol("BlockedList"),
    FriendListRepository: Symbol("FriendList"),
    FriendRequestRepository: Symbol("FriendRequest"),

    // Services
    AuthService: Symbol("AuthService"),
    UserService: Symbol("UserService"),
    PostService: Symbol("PostService"),
    CommentService: Symbol("CommentService"),



    // Controllers
    AuthController: Symbol("AuthController"),
    UserController: Symbol("UserController"),
    PostController: Symbol("PostController"),
    CommentController: Symbol("CommentController"),


    // Providers
    CloudProvider: Symbol("CloudProvider"),
    cacheProvider: Symbol("cacheProvider"),
    NodemailerProvider: Symbol("NodemailerProvider"),
    MailjetProvider: Symbol("MailjetProvider"),
    FirebaseProvider: Symbol("FirebaseProvider"),
};
