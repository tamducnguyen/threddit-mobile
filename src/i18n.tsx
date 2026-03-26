import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

export type AppLanguage = "en" | "vi";

type TranslationParams = Record<string, number | string | undefined>;

const APP_LANGUAGE_KEY = "threddit_app_language";
const DEFAULT_LANGUAGE: AppLanguage = "vi";
let runtimeLanguage: AppLanguage = DEFAULT_LANGUAGE;

const TRANSLATIONS = {
  en: {
    auth_birth_date: "Date of birth",
    auth_choose_birth_date: "Choose date of birth",
    auth_confirm_password: "Confirm password",
    auth_confirm_password_placeholder: "Re-enter your password",
    auth_continue: "Continue",
    auth_continue_with_google: "Continue with Google",
    auth_creating_account: "Creating account...",
    auth_display_name: "Display name",
    auth_display_name_placeholder: "Name shown on your profile",
    auth_email: "Email",
    auth_forgot_password: "Forgot password?",
    auth_gender: "Gender",
    auth_have_account: "Already have an account?",
    auth_log_in: "Log in",
    auth_logging_in: "Logging in...",
    auth_no_account: "Don't have an account?",
    auth_password: "Password",
    auth_password_signup_placeholder:
      "> 8 characters, at least 1 uppercase letter, 1 number, 1 special character",
    auth_sign_up: "Sign up",
    auth_username: "Username",
    auth_username_placeholder: "Your unique username",
    blocked_users_empty: "No blocked users yet.",
    blocked_users_load_more_failed: "Couldn't load more blocked users",
    blocked_users_search_placeholder: "Search blocked users",
    blocked_users_title: "Blocked users",
    blocked_users_total: "{count} blocked users",
    blocked_users_unblock: "Unblock",
    blocked_users_unblock_failed: "Couldn't unblock this user",
    common_apply: "Apply",
    common_back_to_login: "Back to log in",
    common_back_to_signup: "Back to sign up",
    common_cancel: "Cancel",
    common_confirm: "Confirm",
    common_create: "Create",
    common_login_again: "Log in again",
    common_save: "Save",
    common_saving: "Saving...",
    education_bachelor: "Bachelor's",
    education_college: "College",
    education_doctorate: "Doctorate",
    education_high_school: "High school",
    education_master: "Master's",
    follower_list_empty: "No followers yet.",
    follower_list_follow: "Follow",
    follower_list_follow_failed: "Couldn't follow this user",
    follower_list_following: "Following",
    follower_list_load_more_failed: "Couldn't load more followers",
    follower_list_search_placeholder: "Search followers",
    follower_list_title: "Followers",
    follower_list_total: "{count} people",
    follower_list_unfollow_failed: "Couldn't unfollow this user",
    following_list_empty: "No followings yet.",
    following_list_follow: "Follow",
    following_list_following: "Following",
    following_list_load_more_failed: "Couldn't load more following users",
    following_list_search_placeholder: "Search following users",
    following_list_title: "Following",
    following_list_total: "{count} following users",
    following_list_unfollow_failed: "Couldn't update follow status",
    friend_list_empty: "No friends yet.",
    friend_list_load_more_failed: "Couldn't load more friends",
    friend_list_search_placeholder: "Search friends",
    friend_list_title: "Friends list",
    friend_list_total: "{count} friends",
    friend_list_update_failed: "Couldn't update friendship status",
    friend_requests_accept: "Accept",
    friend_requests_accept_failed: "Couldn't accept friend request",
    friend_requests_delete: "Delete",
    friend_requests_delete_failed: "Couldn't delete friend request",
    friend_requests_empty: "No friend requests yet.",
    friend_requests_load_more_failed: "Couldn't load more friend requests",
    friend_requests_search_placeholder: "Search friend requests",
    friend_requests_title: "Friend requests",
    friend_requests_total: "{count} requests",
    gender_female: "Female",
    gender_male: "Male",
    gender_other: "Other",
    language_dialog_description:
      "Choose the language you want to use for the app interface.",
    language_dialog_empty: "No matching languages found.",
    language_dialog_search_placeholder: "Type a keyword to filter languages",
    language_dialog_title: "Change language",
    language_option_en_description: "Show the interface in English",
    language_option_vi_description: "Show the interface in Vietnamese",
    password_dialog_confirm_label: "Confirm new password",
    password_dialog_confirm_placeholder: "Re-enter new password",
    password_dialog_current_label: "Current password",
    password_dialog_current_placeholder: "Enter current password",
    password_dialog_description:
      "Enter your current password and your new password.",
    password_dialog_new_label: "New password",
    password_dialog_new_placeholder: "Enter new password",
    password_dialog_title: "Change password",
    profile_block_report: "Report",
    profile_change_password_confirm_mismatch:
      "The new password confirmation does not match.",
    profile_change_password_enter_all: "Please fill in all fields.",
    profile_change_password_failed: "Couldn't change password",
    profile_change_password_title: "Change password",
    profile_change_password_updated:
      "Your password has been updated. Please log in again.",
    profile_change_username_enter: "Please enter a username.",
    profile_change_username_failed: "Couldn't change username",
    profile_change_username_title: "Change username",
    profile_change_username_updated:
      "Your username has been updated. Please log in again.",
    profile_edit: "Edit profile",
    profile_empty_no_content: "There is no content to display yet.",
    profile_empty_saved_posts: "You haven't saved any posts yet.",
    profile_feature_unavailable: "This feature will be available soon.",
    profile_follow: "Follow",
    profile_follow_failed_follow: "Couldn't follow this user",
    profile_follow_failed_unfollow: "Couldn't unfollow this user",
    profile_following: "Following",
    profile_friendship_accepted: "Unfriend",
    profile_friendship_none: "Add friend",
    profile_friendship_pending_received: "Accept friend request",
    profile_friendship_pending_sent: "Cancel request",
    profile_header_blocked_list: "Blocked users",
    profile_header_change_password: "Change password",
    profile_header_change_username: "Change username",
    profile_header_logout: "Log out",
    profile_info_birth_date: "Date of birth",
    profile_info_education: "Education",
    profile_info_gender: "Gender",
    profile_info_relationship: "Relationship status",
    profile_logout_failed: "Couldn't log out",
    profile_mutual_friends_base: "{count} mutual friends",
    profile_mutual_friends_with_name: "{count} mutual friends including {name}",
    profile_open_profile_failed: "Couldn't open profile",
    profile_saved_button: "Saved",
    profile_section_all_posts: "All posts",
    profile_section_featured: "Featured",
    profile_section_saved_posts: "Saved posts",
    profile_settings_change_language: "Change language",
    profile_settings_change_theme: "Change theme",
    profile_stats_followers: "Followers",
    profile_stats_following: "Following",
    profile_stats_friends: "Friends",
    request_reset_sending_code: "Sending code...",
    request_reset_send_code: "Send code",
    request_reset_subtitle: "Enter your email to receive a recovery code",
    request_reset_title: "Forgot password",
    relationship_dating: "Dating",
    relationship_engage: "Engaged",
    relationship_in_relationship: "In a relationship",
    relationship_married: "Married",
    relationship_single: "Single",
    reset_password_confirming: "Updating...",
    reset_password_subtitle:
      "Enter the verification code sent to your email and your new password",
    reset_password_title: "Reset password",
    username_dialog_description:
      "Your new username will be shown on your profile.",
    username_dialog_placeholder: "username",
    username_dialog_title: "Change username",
    verification_code_expiry: "Code expires in: ",
    verification_code_label: "Verification code",
    verification_resend_code: "Resend code",
    verification_resend_code_countdown: "Resend code ({seconds}s)",
    verify_email_confirming: "Confirming...",
    verify_email_subtitle:
      "A 6-digit verification code has been sent to your email",
    verify_email_title: "Verify email",
    common_you: "You",
    common_pin_post: "Pin post",
    common_unpin_post: "Unpin post",
    common_retry: "Retry",
    common_retry_message: "Please try again.",
    common_share_failed: "Couldn't share",
    common_unshare_failed: "Couldn't undo share",
    common_save_failed: "Couldn't save",
    common_unsave_failed: "Couldn't unsave",
    common_edit: "Edit",
    common_delete_content: "Delete content",
    common_block_user: "Block user",
    common_update_reaction_failed: "Couldn't update reaction",
    common_block_user_failed: "Couldn't block user",
    common_delete_content_failed: "Couldn't delete content",
    common_delete_comment_failed: "Couldn't delete comment",
    common_send_comment_failed: "Couldn't send comment",
    common_update_comment_failed: "Couldn't update comment",
    common_open_camera_failed: "Couldn't open camera",
    common_open_camera_permission_body:
      "Camera permission is required to continue.",
    common_open_library_failed: "Couldn't open library",
    common_open_library_permission_body:
      "Library permission is required to continue.",
    common_load_suggestions_failed: "Couldn't load suggestions.",
    common_max_mentions_reached: "Limit reached",
    common_max_mentions_body: "You can tag up to 10 people.",
    common_loading_comments: "Loading comments...",
    common_no_comments: "No comments yet",
    common_reply_to: "Reply to {name}",
    common_edit_comment: "Edit comment",
    common_comments: "Comments",
    common_user: "User",
    common_report_title: "Report",
    common_report_unavailable:
      "The backend does not currently support reporting on this screen.",
    common_share_own_content_unavailable: "You can't share your own content.",
    common_preview_not_supported: "Preview not supported",
    common_audio_tap_to_play: "Tap to play",
    common_search_friends: "Search friends...",
    common_search_emoji: "Search emoji...",
    common_no_friend_suggestions: "No suggested friends found",
    common_write_comment_placeholder: "Write a comment...",
    common_audio: "Audio",
    common_video: "Video",
    common_reply: "Reply",
    common_view_replies: "View replies",
    common_view_more_replies: "View more replies",
    common_hide_replies: "Hide replies",
    common_loading_replies: "Loading replies...",
    common_open_profile_failed: "Couldn't open profile",
    common_pin_failed: "Couldn't pin post",
    common_unpin_failed: "Couldn't unpin post",
    common_home: "Home",
    common_notifications: "Noti",
    common_profile: "Profile",
    common_or: "OR",
    common_done: "Done",
    edit_profile_title: "Edit profile",
    edit_profile_cover_update: "Update cover image",
    edit_profile_choose_education_title: "Choose education level",
    edit_profile_missing_display_name_title: "Missing display name",
    edit_profile_missing_display_name_body: "Please enter a display name.",
    editor_thinking_placeholder: "What are you thinking?",
    editor_search_name_username: "Search by name or username",
    editor_no_matching_friends: "No matching friends found",
    editor_emoji_title: "Emoji",
    editor_max_media_title: "Media limit exceeded",
    editor_max_media_limit_body: "You can select up to {count} media files.",
    editor_max_media_keep_first_body:
      "Only the first {count} media files will be kept.",
    editor_max_media_add_limit_body: "You can add up to {count} media files.",
    create_content_title: "Create content",
    create_story_title: "Create story",
    create_content_failed: "Couldn't create content",
    edit_content_title: "Edit",
    edit_content_failed: "Couldn't update content",
    article_owner_badge: "You",
    article_pinned_badge: "Pinned",
    article_read_more: "Read more",
    home_feed_empty: "No content in your feed yet.",
    reel_title: "Reel",
    reel_empty: "No reels to display yet.",
    share_popup_share_now: "Share now",
    share_popup_placeholder: "What are you thinking about this post?",
    share_popup_submitting: "Sharing...",
    detail_post_title: "Post details",
    detail_load_post_failed: "Couldn't load post",
    detail_load_comments_failed: "Couldn't load comments",
    detail_refresh_post_failed: "Couldn't refresh post",
    notification_delete_all_failed: "Couldn't delete all notifications",
    notification_delete_failed: "Couldn't delete notification",
    notification_actor_fallback: "User",
    notification_empty: "No notifications yet.",
    notification_empty_unread: "No unread notifications.",
    notification_header_all: "Notifications",
    notification_header_delete_all: "Delete all notifications",
    notification_header_mark_all_read: "Mark all as read",
    notification_header_unread: "Unread notifications",
    notification_item_delete: "Delete notification",
    notification_item_mark_read: "Mark as read",
    notification_load_failed: "Couldn't load notifications",
    notification_load_unread_failed: "Couldn't load unread notifications",
    notification_message_fallback: "sent you a notification.",
    notification_mark_all_failed: "Couldn't mark all notifications as read",
    notification_navigation_missing_content: "Missing content id.",
    notification_navigation_missing_profile: "Missing username.",
    notification_navigation_open_content: "Couldn't open post",
    notification_navigation_open_failed: "Couldn't open notification",
    notification_navigation_unsupported_body:
      "This notification type doesn't have a destination yet.",
    notification_navigation_unsupported_title: "Navigation unavailable",
    notification_section_earlier: "EARLIER",
    notification_section_latest: "LATEST",
    notification_section_today: "TODAY",
    notification_title: "Notifications",
    notification_update_failed: "Couldn't update notification",
    search_action_follow: "Follow",
    search_action_following: "Following",
    search_clear_all: "Clear all",
    search_load_more_posts: "See more posts",
    search_media_label: "Media",
    search_not_found_posts: "No matching posts found.",
    search_not_found_reels: "No matching reels found.",
    search_not_found_users: "No matching users found.",
    search_placeholder: "Search",
    search_recent_empty: "No recent searches yet.",
    search_recent_section: "Recent searches",
    search_section_posts: "Posts",
    search_section_users: "Users",
    search_share_badge: "Shared",
    search_suggestion_section: "Suggested users",
    search_tab_featured: "Featured",
    search_tab_posts: "Posts",
    search_tab_reels: "Reels",
    search_tab_users: "Users",
    search_user_followers: "{count} followers",
    search_view_all: "View all",
    splash_tagline: "Speak freely, stay respectful.",
    minute_ago: "m ago",
    hour_ago: "h ago",
    day_ago: "d ago",
    just_now: "just now",
    follow_notification_message: "started following you",
    following_content_creation_notification_message:
      "just created a new {contentType}",
    friend_content_creation_notification_message:
      "just created a new {contentType}",
    friend_request_notification_message: "sent you a friend request",
    friend_accepted_notification_message: "is now your friend",
    comment_notification_message: "commented on your post",
    reply_comment_notification_message: "replied to your comment",
    mention_in_comment_notification_message: "mentioned you in a comment",
    mention_in_content_notification_message: "mentioned you in a post",
    reaction_content_notification_message: "reacted to your post",
    reaction_comment_notification_message: "reacted to your comment",
    story: "story",
    post: "post",
  },
  vi: {
    auth_birth_date: "Ngày sinh",
    auth_choose_birth_date: "Chọn ngày sinh",
    auth_confirm_password: "Xác nhận mật khẩu",
    auth_confirm_password_placeholder: "Nhập lại mật khẩu",
    auth_continue: "Tiếp tục",
    auth_continue_with_google: "Tiếp tục với Google",
    auth_creating_account: "Đang tạo tài khoản...",
    auth_display_name: "Tên hiển thị",
    auth_display_name_placeholder: "Tên hiển thị trên hồ sơ",
    auth_email: "Email",
    auth_forgot_password: "Quên mật khẩu?",
    auth_gender: "Giới tính",
    auth_have_account: "Đã có tài khoản?",
    auth_log_in: "Đăng nhập",
    auth_logging_in: "Đang đăng nhập...",
    auth_no_account: "Chưa có tài khoản?",
    auth_password: "Mật khẩu",
    auth_password_signup_placeholder:
      "> 8 ký tự, ít nhất 1 chữ hoa, 1 số, 1 ký tự đặc biệt",
    auth_sign_up: "Đăng ký",
    auth_username: "Tên người dùng",
    auth_username_placeholder: "Tên người dùng của bạn",
    blocked_users_empty: "Chưa có người dùng bị chặn.",
    blocked_users_load_more_failed: "Không thể tải thêm người dùng bị chặn",
    blocked_users_search_placeholder: "Tìm kiếm người bị chặn",
    blocked_users_title: "Người dùng bị chặn",
    blocked_users_total: "{count} người bị chặn",
    blocked_users_unblock: "Bỏ chặn",
    blocked_users_unblock_failed: "Không thể bỏ chặn người dùng này",
    common_apply: "Áp dụng",
    common_back_to_login: "Quay lại đăng nhập",
    common_back_to_signup: "Quay lại đăng ký",
    common_cancel: "Hủy",
    common_confirm: "Xác nhận",
    common_create: "Tạo",
    common_login_again: "Đăng nhập lại",
    common_save: "Lưu",
    common_saving: "Đang lưu...",
    education_bachelor: "Cử nhân",
    education_college: "Cao đẳng",
    education_doctorate: "Tiến sĩ",
    education_high_school: "Trung học",
    education_master: "Thạc sĩ",
    follower_list_empty: "Chưa có người theo dõi.",
    follower_list_follow: "Theo dõi",
    follower_list_follow_failed: "Không thể theo dõi người này",
    follower_list_following: "Đang theo dõi",
    follower_list_load_more_failed: "Không thể tải thêm người theo dõi",
    follower_list_search_placeholder: "Tìm kiếm người theo dõi",
    follower_list_title: "Người theo dõi",
    follower_list_total: "{count} người",
    follower_list_unfollow_failed: "Không thể bỏ theo dõi người này",
    following_list_empty: "Chưa theo dõi ai.",
    following_list_follow: "Theo dõi",
    following_list_following: "Đang theo dõi",
    following_list_load_more_failed: "Không thể tải thêm người đang theo dõi",
    following_list_search_placeholder: "Tìm kiếm người đang theo dõi",
    following_list_title: "Đang theo dõi",
    following_list_total: "{count} người",
    following_list_unfollow_failed: "Không thể cập nhật trạng thái theo dõi",
    friend_list_empty: "Chưa có bạn bè.",
    friend_list_load_more_failed: "Không thể tải thêm bạn bè",
    friend_list_search_placeholder: "Tìm kiếm bạn bè",
    friend_list_title: "Danh sách bạn bè",
    friend_list_total: "{count} bạn bè",
    friend_list_update_failed: "Không thể cập nhật trạng thái bạn bè",
    friend_requests_accept: "Chấp nhận",
    friend_requests_accept_failed: "Không thể chấp nhận lời mời kết bạn",
    friend_requests_delete: "Xóa",
    friend_requests_delete_failed: "Không thể xóa lời mời kết bạn",
    friend_requests_empty: "Chưa có lời mời kết bạn.",
    friend_requests_load_more_failed: "Không thể tải thêm lời mời",
    friend_requests_search_placeholder: "Tìm kiếm lời mời kết bạn",
    friend_requests_title: "Lời mời kết bạn",
    friend_requests_total: "{count} lời mời",
    gender_female: "Nữ",
    gender_male: "Nam",
    gender_other: "Khác",
    language_dialog_description:
      "Chọn ngôn ngữ bạn muốn sử dụng cho giao diện ứng dụng.",
    language_dialog_empty: "Không tìm thấy ngôn ngữ phù hợp.",
    language_dialog_search_placeholder: "Nhập từ khóa để lọc ngôn ngữ",
    language_dialog_title: "Đổi ngôn ngữ",
    language_option_en_description: "Hiển thị giao diện bằng tiếng Anh",
    language_option_vi_description: "Hiển thị giao diện bằng tiếng Việt",
    password_dialog_confirm_label: "Xác nhận mật khẩu mới",
    password_dialog_confirm_placeholder: "Nhập lại mật khẩu mới",
    password_dialog_current_label: "Mật khẩu hiện tại",
    password_dialog_current_placeholder: "Nhập mật khẩu hiện tại",
    password_dialog_description:
      "Nhập mật khẩu hiện tại và mật khẩu mới của bạn.",
    password_dialog_new_label: "Mật khẩu mới",
    password_dialog_new_placeholder: "Nhập mật khẩu mới",
    password_dialog_title: "Đổi mật khẩu",
    profile_block_report: "Báo cáo",
    profile_change_password_confirm_mismatch:
      "Xác nhận mật khẩu mới không khớp.",
    profile_change_password_enter_all: "Vui lòng nhập đầy đủ thông tin.",
    profile_change_password_failed: "Không thể đổi mật khẩu",
    profile_change_password_title: "Đổi mật khẩu",
    profile_change_password_updated:
      "Mật khẩu đã được cập nhật. Vui lòng đăng nhập lại.",
    profile_change_username_enter: "Vui lòng nhập tên người dùng.",
    profile_change_username_failed: "Không thể đổi tên người dùng",
    profile_change_username_title: "Đổi tên người dùng",
    profile_change_username_updated:
      "Tên người dùng đã được cập nhật. Vui lòng đăng nhập lại.",
    profile_edit: "Chỉnh sửa hồ sơ",
    profile_empty_no_content: "Chưa có nội dung để hiển thị.",
    profile_empty_saved_posts: "Bạn chưa lưu bài viết nào.",
    profile_feature_unavailable: "Tính năng này sẽ sớm có.",
    profile_follow: "Theo dõi",
    profile_follow_failed_follow: "Không thể theo dõi",
    profile_follow_failed_unfollow: "Không thể bỏ theo dõi",
    profile_following: "Đang theo dõi",
    profile_friendship_accepted: "Hủy kết bạn",
    profile_friendship_none: "Kết bạn",
    profile_friendship_pending_received: "Chấp nhận lời mời",
    profile_friendship_pending_sent: "Hủy lời mời",
    profile_header_blocked_list: "Người bị chặn",
    profile_header_change_password: "Đổi mật khẩu",
    profile_header_change_username: "Đổi tên người dùng",
    profile_header_logout: "Đăng xuất",
    profile_info_birth_date: "Ngày sinh",
    profile_info_education: "Học vấn",
    profile_info_gender: "Giới tính",
    profile_info_relationship: "Tình trạng quan hệ",
    profile_logout_failed: "Không thể đăng xuất",
    profile_mutual_friends_base: "{count} bạn chung",
    profile_mutual_friends_with_name: "{count} bạn chung bao gồm {name}",
    profile_open_profile_failed: "Không thể mở hồ sơ",
    profile_saved_button: "Đã lưu",
    profile_section_all_posts: "Tất cả bài viết",
    profile_section_featured: "Nổi bật",
    profile_section_saved_posts: "Bài viết đã lưu",
    profile_settings_change_language: "Đổi ngôn ngữ",
    profile_settings_change_theme: "Đổi giao diện",
    profile_stats_followers: "Người theo dõi",
    profile_stats_following: "Đang theo dõi",
    profile_stats_friends: "Bạn bè",
    request_reset_sending_code: "Đang gửi mã...",
    request_reset_send_code: "Gửi mã",
    request_reset_subtitle: "Nhập email để nhận mã khôi phục",
    request_reset_title: "Quên mật khẩu",
    relationship_dating: "Đang hẹn hò",
    relationship_engage: "Đính hôn",
    relationship_in_relationship: "Đang trong mối quan hệ",
    relationship_married: "Đã kết hôn",
    relationship_single: "Độc thân",
    reset_password_confirming: "Đang cập nhật...",
    reset_password_subtitle:
      "Nhập mã xác thực đã gửi qua email và mật khẩu mới",
    reset_password_title: "Đặt lại mật khẩu",
    username_dialog_description:
      "Tên người dùng mới sẽ hiển thị trên hồ sơ của bạn.",
    username_dialog_placeholder: "tên_người_dùng",
    username_dialog_title: "Đổi tên người dùng",
    verification_code_expiry: "Mã hết hạn sau: ",
    verification_code_label: "Mã xác thực",
    verification_resend_code: "Gửi lại mã",
    verification_resend_code_countdown: "Gửi lại mã ({seconds}s)",
    verify_email_confirming: "Đang xác nhận...",
    verify_email_subtitle: "Mã xác thực 6 chữ số đã được gửi đến email của bạn",
    verify_email_title: "Xác minh email",
    common_you: "Bạn",
    common_pin_post: "Ghim bài viết",
    common_unpin_post: "Bỏ ghim bài viết",
    common_retry: "Thử lại",
    common_retry_message: "Vui lòng thử lại.",
    common_share_failed: "Không thể chia sẻ",
    common_unshare_failed: "Không thể hủy chia sẻ",
    common_save_failed: "Không thể lưu",
    common_unsave_failed: "Không thể bỏ lưu",
    common_edit: "Chỉnh sửa",
    common_delete_content: "Xóa nội dung",
    common_block_user: "Chặn người dùng",
    common_update_reaction_failed: "Không thể cập nhật cảm xúc",
    common_block_user_failed: "Không thể chặn người dùng",
    common_delete_content_failed: "Không thể xóa nội dung",
    common_delete_comment_failed: "Không thể xóa bình luận",
    common_send_comment_failed: "Không thể gửi bình luận",
    common_update_comment_failed: "Không thể cập nhật bình luận",
    common_open_camera_failed: "Không thể mở camera",
    common_open_camera_permission_body: "Cần cấp quyền camera để tiếp tục.",
    common_open_library_failed: "Không thể mở thư viện",
    common_open_library_permission_body: "Cần cấp quyền thư viện để tiếp tục.",
    common_load_suggestions_failed: "Không thể tải gợi ý.",
    common_max_mentions_reached: "Đã đạt giới hạn",
    common_max_mentions_body: "Bạn có thể tag tối đa 10 người.",
    common_loading_comments: "Đang tải bình luận...",
    common_no_comments: "Chưa có bình luận",
    common_reply_to: "Trả lời {name}",
    common_edit_comment: "Chỉnh sửa bình luận",
    common_comments: "Bình luận",
    common_user: "Người dùng",
    common_report_title: "Báo cáo",
    common_report_unavailable:
      "Backend hiện chưa hỗ trợ báo cáo ở màn hình này.",
    common_share_own_content_unavailable:
      "Bạn không thể chia sẻ nội dung của chính mình.",
    common_preview_not_supported: "Không hỗ trợ xem trước",
    common_audio_tap_to_play: "Nhấn để phát",
    common_search_friends: "Tìm bạn bè...",
    common_search_emoji: "Tìm emoji...",
    common_no_friend_suggestions: "Không có gợi ý bạn bè",
    common_write_comment_placeholder: "Viết bình luận...",
    common_audio: "Âm thanh",
    common_video: "Video",
    common_reply: "Trả lời",
    common_view_replies: "Xem phản hồi",
    common_view_more_replies: "Xem thêm phản hồi",
    common_hide_replies: "Ẩn phản hồi",
    common_loading_replies: "Đang tải phản hồi...",
    common_open_profile_failed: "Không thể mở hồ sơ",
    common_pin_failed: "Không thể ghim bài viết",
    common_unpin_failed: "Không thể bỏ ghim bài viết",
    common_home: "Trang chủ",
    common_notifications: "Thông báo",
    common_profile: "Hồ sơ",
    common_or: "HOẶC",
    common_done: "Xong",
    edit_profile_title: "Chỉnh sửa hồ sơ",
    edit_profile_cover_update: "Cập nhật ảnh bìa",
    edit_profile_choose_education_title: "Chọn trình độ học vấn",
    edit_profile_missing_display_name_title: "Thiếu tên hiển thị",
    edit_profile_missing_display_name_body: "Vui lòng nhập tên hiển thị.",
    editor_thinking_placeholder: "Bạn đang nghĩ gì?",
    editor_search_name_username: "Tìm theo tên hoặc username",
    editor_no_matching_friends: "Không tìm thấy bạn bè phù hợp",
    editor_emoji_title: "Emoji",
    editor_max_media_title: "Vượt giới hạn media",
    editor_max_media_limit_body: "Bạn có thể chọn tối đa {count} media.",
    editor_max_media_keep_first_body: "Chỉ giữ lại {count} media đầu tiên.",
    editor_max_media_add_limit_body: "Bạn có thể thêm tối đa {count} media.",
    create_content_title: "Tạo nội dung",
    create_story_title: "Tạo tin",
    create_content_failed: "Không thể tạo nội dung",
    edit_content_title: "Chỉnh sửa",
    edit_content_failed: "Không thể cập nhật nội dung",
    article_owner_badge: "Bạn",
    article_pinned_badge: "Đã ghim",
    article_read_more: "Xem thêm",
    home_feed_empty: "Chưa có nội dung trong bảng tin.",
    reel_title: "Reel",
    reel_empty: "Chưa có reel để hiển thị.",
    share_popup_share_now: "Chia sẻ ngay",
    share_popup_placeholder: "Bạn nghĩ gì về bài viết này?",
    share_popup_submitting: "Đang chia sẻ...",
    detail_post_title: "Chi tiết bài viết",
    detail_load_post_failed: "Không thể tải bài viết",
    detail_load_comments_failed: "Không thể tải bình luận",
    detail_refresh_post_failed: "Không thể làm mới bài viết",
    notification_delete_all_failed: "Không thể xóa tất cả thông báo",
    notification_delete_failed: "Không thể xóa thông báo",
    notification_actor_fallback: "Người dùng",
    notification_empty: "Chưa có thông báo.",
    notification_empty_unread: "Không có thông báo chưa đọc.",
    notification_header_all: "Thông báo",
    notification_header_delete_all: "Xóa tất cả thông báo",
    notification_header_mark_all_read: "Đánh dấu tất cả là đã đọc",
    notification_header_unread: "Thông báo chưa đọc",
    notification_item_delete: "Xóa thông báo",
    notification_item_mark_read: "Đánh dấu đã đọc",
    notification_load_failed: "Không thể tải thông báo",
    notification_load_unread_failed: "Không thể tải thông báo chưa đọc",
    notification_message_fallback: "đã gửi cho bạn một thông báo.",
    notification_mark_all_failed: "Không thể đánh dấu tất cả là đã đọc",
    notification_navigation_missing_content: "Thiếu ID nội dung.",
    notification_navigation_missing_profile: "Thiếu tên người dùng.",
    notification_navigation_open_content: "Không thể mở bài viết",
    notification_navigation_open_failed: "Không thể mở thông báo",
    notification_navigation_unsupported_body:
      "Loại thông báo này chưa có đích điều hướng.",
    notification_navigation_unsupported_title: "Không hỗ trợ điều hướng",
    notification_section_earlier: "TRƯỚC ĐÓ",
    notification_section_latest: "MỚI NHẤT",
    notification_section_today: "HÔM NAY",
    notification_title: "Thông báo",
    notification_update_failed: "Không thể cập nhật thông báo",
    search_action_follow: "Theo dõi",
    search_action_following: "Đang theo dõi",
    search_clear_all: "Xóa tất cả",
    search_load_more_posts: "Xem thêm bài viết",
    search_media_label: "Media",
    search_not_found_posts: "Không tìm thấy bài viết phù hợp.",
    search_not_found_reels: "Không tìm thấy reel phù hợp.",
    search_not_found_users: "Không tìm thấy người dùng phù hợp.",
    search_placeholder: "Tìm kiếm",
    search_recent_empty: "Chưa có tìm kiếm gần đây.",
    search_recent_section: "Tìm kiếm gần đây",
    search_section_posts: "Bài viết",
    search_section_users: "Người dùng",
    search_share_badge: "Đã chia sẻ",
    search_suggestion_section: "Gợi ý người dùng",
    search_tab_featured: "Nổi bật",
    search_tab_posts: "Bài viết",
    search_tab_reels: "Reel",
    search_tab_users: "Người dùng",
    search_user_followers: "{count} người theo dõi",
    search_view_all: "Xem tất cả",
    splash_tagline: "Cất lời tự do, giữ lời tôn trọng.",
    minute_ago: " phút trước",
    hour_ago: " giờ trước",
    day_ago: " ngày trước",
    just_now: "vừa xong",
    follow_notification_message: "đã bắt đầu theo dõi bạn",
    following_content_creation_notification_message:
      "vừa mới đăng tải {contentType} mới",
    friend_content_creation_notification_message:
      "vừa mới đăng tải {contentType} mới",
    friend_request_notification_message: "đã gửi lời mời kết bạn",
    friend_accepted_notification_message: "từ bây giờ đã là bạn bè",
    comment_notification_message: "đã bình luận vào bài viết của bạn",
    reply_comment_notification_message: "đã trả lời bình luận của bạn",
    mention_in_comment_notification_message: "đề cập bạn trong một bình luận",
    mention_in_content_notification_message: "đề cập bạn trong một bài viết",
    reaction_content_notification_message: "đã thả cảm xúc bài viết của bạn",
    reaction_comment_notification_message: "đã thả cảm xúc bình luận của bạn",
    story: "tin",
    post: "bài viết",
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.vi;

type LanguageContextValue = {
  isHydratingLanguage: boolean;
  language: AppLanguage;
  setLanguage: (value: AppLanguage) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function normalizeLanguage(value: string | null | undefined): AppLanguage {
  return value === "en" ? "en" : DEFAULT_LANGUAGE;
}

function interpolate(template: string, params?: TranslationParams) {
  if (!params) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    return value === undefined ? "" : `${value}`;
  });
}

export function getTranslation(
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams,
) {
  const template =
    TRANSLATIONS[language][key] ?? TRANSLATIONS[DEFAULT_LANGUAGE][key] ?? key;

  return interpolate(template, params);
}

export function getCurrentAppLanguage() {
  return runtimeLanguage;
}

async function hydrateStoredLanguage() {
  try {
    return normalizeLanguage(await SecureStore.getItemAsync(APP_LANGUAGE_KEY));
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

async function setStoredLanguage(language: AppLanguage) {
  try {
    await SecureStore.setItemAsync(APP_LANGUAGE_KEY, language);
  } catch {
    // Keep in-memory language usable even when persistence fails.
  }
}

export function AppLanguageProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<AppLanguage>(DEFAULT_LANGUAGE);
  const [isHydratingLanguage, setIsHydratingLanguage] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    const loadStoredLanguage = async () => {
      const nextLanguage = await hydrateStoredLanguage();

      if (isCancelled) {
        return;
      }

      runtimeLanguage = nextLanguage;
      setLanguageState(nextLanguage);
      setIsHydratingLanguage(false);
    };

    void loadStoredLanguage();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isHydratingLanguage) {
      return;
    }

    void setStoredLanguage(language);
  }, [isHydratingLanguage, language]);

  const setLanguage = useCallback((value: AppLanguage) => {
    runtimeLanguage = value;
    setLanguageState(value);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      getTranslation(language, key, params),
    [language],
  );

  const value = useMemo(
    () => ({
      isHydratingLanguage,
      language,
      setLanguage,
      t,
    }),
    [isHydratingLanguage, language, setLanguage, t],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useAppLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useAppLanguage must be used within AppLanguageProvider.");
  }

  return context;
}
