import { getCurrentAppLanguage, type AppLanguage } from "../i18n";

export const errorCode = {
  auth: {
    signup: {
      too_many_attempts: "01",
      mail_throttled: "02",
      password_mismatch: "03",
      email_exists: "04",
      username_exists: "05",
      mail_failed: "06",
    },
    verify: {
      too_many_attempts: "07",
      invalid_or_expired_code: "08",
      already_verified: "09",
    },
    resend_verification_code: {
      too_many_attempts: "10",
      mail_throttled: "11",
      email_not_exists: "12",
      already_verified: "13",
      mail_failed: "14",
    },
    signin: {
      credential_incorrect: "15",
      account_not_activate: "16",
    },
    reset_password: {
      too_many_attempts: "17",
      mail_throttled: "18",
      email_not_exists: "19",
      mail_failed: "20",
    },
    verify_reset_password: {
      too_many_attempts: "21",
      password_mismatch: "22",
      email_not_exists: "23",
      invalid_or_expired_code: "24",
    },
  },
  account: {
    update_password: {
      user_not_found: "30",
      not_support_this_auth_method: "31",
      passport_same: "32",
      password_mismatch: "33",
      password_incorrect: "34",
    },
    update_username: {
      user_not_found: "35",
      username_duplicate: "36",
      username_exist: "37",
    },
    get_user_info: {
      user_not_found: "38",
    },
    delete_account: {
      user_not_found: "39",
      too_many_attempts: "40",
      mail_throttled: "41",
      mail_failed: "42",
      invalid_or_expired_code: "43",
    },
  },
  profile: {
    get_profile: {
      user_not_found: "44",
      target_user_block: "132",
    },
    search_profile: {
      cursor_invalid: "249",
    },
    update_profile: {
      no_field_to_update: "47",
      user_not_found: "45",
      username_exist: "46",
    },
    update_avatar: {
      invalid_key: "54",
      upload_not_found: "55",
      invalid_size: "56",
      upload_too_large: "57",
    },
    update_background: {
      invalid_key: "58",
      upload_not_found: "59",
      invalid_size: "60",
      upload_too_large: "61",
    },
  },
  storage: {
    upload_failed: "155",
    invalid_upload_session_id: "156",
    media_file_too_large: "157",
    invalid_media_content_type: "158",
    content_not_found: "196",
    invalid_media_file_number: "198",
    story_must_have_one_media: "199",
    invalid_content_type: "48",
    invalid_key: "62",
    object_not_found: "63",
    invalid_media_key: "154",
  },
  common: {
    token_not_found: "50",
    session_revoked: "51",
    account_not_activate: "52",
    too_many_requests: "53",
  },
  http: {
    check_toxic: {
      toxic: "188",
    },
    common: {
      time_out: "189",
    },
  },
  follow: {
    get_follow_number: {
      user_not_found: "64",
      target_user_block: "75",
    },
    get_follower_list: {
      user_not_found: "65",
      target_user_block: "76",
      cursor_invalid: "66",
    },
    get_following_list: {
      user_not_found: "67",
      target_user_block: "77",
      cursor_invalid: "68",
    },
    post_follow: {
      followee_blocked: "89",
      cant_self_follow: "69",
      user_not_found: "70",
      follow_already: "71",
    },
    delete_follow: {
      user_not_found: "72",
      follow_not_found: "73",
    },
    get_follow_state: {
      user_not_found: "74",
      target_user_block: "78",
    },
  },
  friendship: {
    send_request: {
      recipient_blocked: "100",
      cant_self_request: "90",
      user_not_found: "91",
      friendship_exists: "92",
      request_already_sent: "93",
    },
    get_received_requests: {
      cursor_invalid: "94",
    },
    get_sent_requests: {
      cursor_invalid: "95",
    },
    accept_request: {
      user_not_found: "96",
      request_not_found: "97",
      cant_accept_self: "98",
    },
    reject_request: {
      request_not_found: "101",
    },
    cancel_request: {
      request_not_found: "103",
    },
    get_friend_list: {
      user_not_found: "106",
      target_user_block: "133",
      cursor_invalid: "107",
    },
    get_mutual_friend_list: {
      user_not_found: "108",
      target_user_block: "134",
      cursor_invalid: "109",
      cant_self_get: "120",
    },
    get_friend_count: {
      success: "110",
    },
    get_user_friend_count: {
      user_not_found: "111",
      target_user_block: "135",
    },
    get_friend_status: {
      user_not_found: "115",
      target_user_block: "136",
      cant_self_check: "116",
    },
    unfriend: {
      user_not_found: "117",
      friend_not_found: "118",
      cant_self_unfriend: "119",
    },
    get_mutual_friend_count: {
      user_not_found: "112",
      target_user_block: "137",
      cant_self_get: "121",
    },
    get_sent_request_count: {
      success: "113",
    },
    get_received_request_count: {
      success: "114",
    },
  },
  content: {
    get_timeline_content: {
      user_not_found: "138",
      cursor_invalid: "139",
      target_user_block: "140",
    },
    get_saved_content: {
      cursor_invalid: "141",
    },
    save_content: {
      user_not_found: "159",
      not_found: "160",
      already: "161",
    },
    unsave_content: {
      user_not_found: "162",
      not_found: "163",
      not_save: "164",
    },
    reaction_content: {
      user_not_found: "165",
      not_found: "166",
      already: "167",
      target_user_block: "243",
    },
    update_reaction_content: {
      user_not_found: "168",
      not_found: "169",
      not_reacted: "170",
      already: "171",
      target_user_block: "244",
    },
    delete_reaction_content: {
      user_not_found: "172",
      not_found: "173",
      not_reacted: "174",
      target_user_block: "245",
    },
    reaction_comment: {
      user_not_found: "233",
      not_found: "234",
      already: "235",
      target_user_block: "246",
    },
    update_reaction_comment: {
      user_not_found: "236",
      not_found: "237",
      not_reacted: "238",
      already: "239",
      target_user_block: "247",
    },
    delete_reaction_comment: {
      user_not_found: "240",
      not_found: "241",
      not_reacted: "242",
      target_user_block: "248",
    },
    share_content: {
      user_not_found: "175",
      not_found: "176",
      target_user_block: "177",
      already: "178",
    },
    update_share_content: {
      user_not_found: "179",
      not_found: "180",
      target_user_block: "181",
      no_field_to_update: "182",
      not_share: "183",
    },
    unshare_content: {
      user_not_found: "184",
      not_found: "185",
      target_user_block: "186",
      not_share: "187",
    },
    comment: {
      content_not_found: "211",
      parent_comment_not_found: "217",
      user_not_found: "212",
      target_user_block: "213",
      parent_commenter_block: "220",
      text_or_media_required: "214",
      only_one_media_allowed: "215",
      confirm_media_failed: "216",
    },
    delete_comment: {
      not_found: "218",
    },
    get_comment: {
      content_not_found: "222",
      target_user_block: "223",
      cursor_invalid: "224",
    },
    get_detail_comment: {
      not_found: "219",
      target_user_block: "221",
    },
    get_child_comments: {
      not_found: "232",
    },
    update_comment: {
      not_found: "225",
      target_user_block: "226",
      parent_commenter_block: "227",
      no_field_to_update: "228",
      text_or_media_required: "229",
      only_one_media_allowed: "230",
      confirm_media_failed: "231",
    },
    create_post: {
      user_not_found: "142",
      text_or_media_required: "143",
      story_must_have_one_media: "144",
      confirm_media_failed: "145",
    },
    update_content: {
      not_found: "200",
      no_field_to_update: "201",
      text_or_media_required: "202",
      story_must_have_one_media: "203",
      invalid_media_key: "204",
    },
    get_friend_story: {
      cursor_invalid: "146",
    },
    get_my_story: {
      cursor_invalid: "206",
    },
    get_my_current_story: {
      cursor_invalid: "205",
    },
    get_other_current_story: {
      user_not_found: "207",
      cursor_invalid: "208",
      target_user_block: "209",
    },
    get_pinned_story: {
      user_not_found: "191",
      cursor_invalid: "190",
      target_user_block: "192",
    },
    get_content: {
      not_found: "147",
    },
    get_content_by_key: {
      cursor_invalid: "250",
    },
    pin_content: {
      not_found: "148",
      already_pinned: "149",
      only_one_post_allowed: "150",
    },
    unpin_content: {
      not_found: "151",
      already_unpinned: "152",
    },
    delete_content: {
      not_found: "153",
    },
  },
  block: {
    post_block: {
      user_not_found: "122",
      cant_self_block: "123",
      already_blocked: "124",
    },
    delete_block: {
      user_not_found: "125",
      cant_self_unblock: "126",
      not_blocked: "127",
    },
    get_blocked_list: {
      user_not_found: "128",
      cursor_invalid: "129",
    },
    get_block_status: {
      user_not_found: "130",
      cant_self_check: "131",
    },
  },
  notification: {
    create_stream: {
      user_not_found: "81",
    },
    get_notification: {
      user_not_found: "82",
      cursor_invalid: "83",
    },
    get_unread_notification: {
      user_not_found: "84",
      cursor_invalid: "85",
    },
    read_notification: {
      not_found_or_already_read: "86",
    },
    delete_notification: {
      not_found: "87",
    },
    get_count_unread: {
      user_not_found: "88",
    },
  },
} as const;

type ErrorCodePath = {
  action: string;
  domain: string;
  reason: string;
};

const CODE_PATH_MAP = new Map<string, ErrorCodePath>();

function collectCodes(
  value: Record<string, unknown>,
  path: string[] = [],
) {
  Object.entries(value).forEach(([key, nextValue]) => {
    if (typeof nextValue === "string") {
      const [domain = "common", action = "common", reason = key] = [...path, key];
      CODE_PATH_MAP.set(nextValue, { action, domain, reason });
      return;
    }

    if (nextValue && typeof nextValue === "object") {
      collectCodes(nextValue as Record<string, unknown>, [...path, key]);
    }
  });
}

collectCodes(errorCode);

const GENERIC_REASON_MESSAGES = {
  en: {
    account_not_activate: "Your account has not been activated yet.",
    already: "This action has already been performed.",
    already_blocked: "This user is already blocked.",
    already_pinned: "This content is already pinned.",
    already_unpinned: "This content is already unpinned.",
    already_verified: "This account is already verified.",
    cant_accept_self: "You cannot accept your own request.",
    cant_self_block: "You cannot block yourself.",
    cant_self_check: "You cannot perform this check for yourself.",
    cant_self_follow: "You cannot follow yourself.",
    cant_self_get: "You cannot perform this action for yourself.",
    cant_self_request: "You cannot send a friend request to yourself.",
    cant_self_unfriend: "You cannot unfriend yourself.",
    cant_self_unblock: "You cannot unblock yourself.",
    confirm_media_failed: "Failed to confirm uploaded media.",
    content_not_found: "Content not found.",
    credential_incorrect: "Incorrect email or password.",
    cursor_invalid: "The pagination cursor is invalid.",
    email_exists: "This email already exists.",
    email_not_exists: "Email does not exist.",
    follow_already: "You are already following this user.",
    follow_not_found: "Follow relationship not found.",
    followee_blocked: "You cannot follow this user.",
    friend_not_found: "Friend not found.",
    friendship_exists: "A friendship relationship already exists.",
    invalid_content_type: "Invalid content type.",
    invalid_key: "The provided key is invalid.",
    invalid_media_content_type: "Invalid media content type.",
    invalid_media_file_number: "Invalid number of media files.",
    invalid_media_key: "Invalid media key.",
    invalid_or_expired_code: "The code is invalid or has expired.",
    invalid_size: "Invalid file size.",
    invalid_upload_session_id: "Invalid upload session.",
    mail_failed: "Failed to send email.",
    mail_throttled: "Email sending is temporarily rate-limited.",
    media_file_too_large: "The media file is too large.",
    no_field_to_update: "There is no data to update.",
    not_blocked: "This user is not blocked.",
    not_found: "Requested resource not found.",
    not_found_or_already_read: "Notification not found or already read.",
    not_reacted: "You have not reacted yet.",
    not_save: "This content has not been saved.",
    not_share: "This content has not been shared.",
    not_support_this_auth_method:
      "This account does not support this authentication method.",
    object_not_found: "Requested file object not found.",
    only_one_media_allowed: "Only one media file is allowed.",
    only_one_post_allowed: "Only one pinned post is allowed.",
    parent_comment_not_found: "Parent comment not found.",
    parent_commenter_block: "You cannot interact with this blocked comment thread.",
    passport_same: "The new password must be different from the current password.",
    password_incorrect: "Current password is incorrect.",
    password_mismatch: "Passwords do not match.",
    recipient_blocked: "You cannot send a request to this user.",
    request_already_sent: "A friend request has already been sent.",
    request_not_found: "Friend request not found.",
    session_revoked: "Your session has been revoked. Please log in again.",
    story_must_have_one_media: "A story must include exactly one media file.",
    success: "Success.",
    target_user_block: "You cannot access this user's data.",
    text_or_media_required: "Text or media is required.",
    time_out: "The request timed out. Please try again.",
    token_not_found: "You need to log in to continue.",
    too_many_attempts: "Too many attempts. Please try again later.",
    too_many_requests: "Too many requests. Please try again later.",
    toxic: "The content violates community safety rules.",
    upload_failed: "Uploading media failed.",
    upload_not_found: "Upload session not found.",
    upload_too_large: "The uploaded file is too large.",
    user_not_found: "User not found.",
    username_duplicate: "This username is already taken.",
    username_exist: "This username is already taken.",
    username_exists: "This username is already taken.",
  },
  vi: {
    account_not_activate: "Tài khoản của bạn chưa được kích hoạt.",
    already: "Hành động này đã được thực hiện trước đó.",
    already_blocked: "Người dùng này đã bị chặn.",
    already_pinned: "Nội dung này đã được ghim.",
    already_unpinned: "Nội dung này đã được bỏ ghim.",
    already_verified: "Tài khoản này đã được xác thực.",
    cant_accept_self: "Bạn không thể chấp nhận lời mời của chính mình.",
    cant_self_block: "Bạn không thể tự chặn chính mình.",
    cant_self_check: "Bạn không thể thực hiện kiểm tra này với chính mình.",
    cant_self_follow: "Bạn không thể tự theo dõi chính mình.",
    cant_self_get: "Bạn không thể thực hiện thao tác này với chính mình.",
    cant_self_request: "Bạn không thể gửi lời mời kết bạn cho chính mình.",
    cant_self_unfriend: "Bạn không thể tự hủy kết bạn với chính mình.",
    cant_self_unblock: "Bạn không thể tự bỏ chặn chính mình.",
    confirm_media_failed: "Không thể xác nhận tệp media đã tải lên.",
    content_not_found: "Không tìm thấy nội dung.",
    credential_incorrect: "Email hoặc mật khẩu không chính xác.",
    cursor_invalid: "Con trỏ phân trang không hợp lệ.",
    email_exists: "Email này đã tồn tại.",
    email_not_exists: "Email không tồn tại.",
    follow_already: "Bạn đã theo dõi người dùng này rồi.",
    follow_not_found: "Không tìm thấy trạng thái theo dõi.",
    followee_blocked: "Bạn không thể theo dõi người dùng này.",
    friend_not_found: "Không tìm thấy bạn bè.",
    friendship_exists: "Quan hệ bạn bè đã tồn tại.",
    invalid_content_type: "Loại nội dung không hợp lệ.",
    invalid_key: "Khóa được cung cấp không hợp lệ.",
    invalid_media_content_type: "Loại media không hợp lệ.",
    invalid_media_file_number: "Số lượng tệp media không hợp lệ.",
    invalid_media_key: "Khóa media không hợp lệ.",
    invalid_or_expired_code: "Mã xác thực không hợp lệ hoặc đã hết hạn.",
    invalid_size: "Kích thước tệp không hợp lệ.",
    invalid_upload_session_id: "Phiên tải lên không hợp lệ.",
    mail_failed: "Không thể gửi email.",
    mail_throttled: "Tác vụ gửi email đang bị giới hạn tạm thời.",
    media_file_too_large: "Tệp media quá lớn.",
    no_field_to_update: "Không có dữ liệu nào để cập nhật.",
    not_blocked: "Người dùng này chưa bị chặn.",
    not_found: "Không tìm thấy tài nguyên được yêu cầu.",
    not_found_or_already_read: "Không tìm thấy thông báo hoặc thông báo đã được đọc.",
    not_reacted: "Bạn chưa thả cảm xúc cho mục này.",
    not_save: "Nội dung này chưa được lưu.",
    not_share: "Nội dung này chưa được chia sẻ.",
    not_support_this_auth_method:
      "Tài khoản này không hỗ trợ phương thức đăng nhập hiện tại.",
    object_not_found: "Không tìm thấy đối tượng tệp đã yêu cầu.",
    only_one_media_allowed: "Chỉ được phép có một tệp media.",
    only_one_post_allowed: "Chỉ được phép ghim một bài viết.",
    parent_comment_not_found: "Không tìm thấy bình luận cha.",
    parent_commenter_block: "Bạn không thể tương tác với chuỗi bình luận này.",
    passport_same: "Mật khẩu mới phải khác mật khẩu hiện tại.",
    password_incorrect: "Mật khẩu hiện tại không chính xác.",
    password_mismatch: "Mật khẩu xác nhận không khớp.",
    recipient_blocked: "Bạn không thể gửi lời mời cho người dùng này.",
    request_already_sent: "Lời mời kết bạn đã được gửi trước đó.",
    request_not_found: "Không tìm thấy lời mời kết bạn.",
    session_revoked: "Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại.",
    story_must_have_one_media: "Tin phải có đúng một tệp media.",
    success: "Thành công.",
    target_user_block: "Bạn không thể truy cập dữ liệu của người dùng này.",
    text_or_media_required: "Nội dung phải có văn bản hoặc media.",
    time_out: "Yêu cầu đã hết thời gian chờ. Vui lòng thử lại.",
    token_not_found: "Bạn cần đăng nhập để tiếp tục.",
    too_many_attempts: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.",
    too_many_requests: "Có quá nhiều yêu cầu. Vui lòng thử lại sau.",
    toxic: "Nội dung vi phạm quy tắc an toàn cộng đồng.",
    upload_failed: "Tải media lên thất bại.",
    upload_not_found: "Không tìm thấy phiên tải lên.",
    upload_too_large: "Tệp tải lên quá lớn.",
    user_not_found: "Không tìm thấy người dùng.",
    username_duplicate: "Tên người dùng này đã được sử dụng.",
    username_exist: "Tên người dùng này đã được sử dụng.",
    username_exists: "Tên người dùng này đã được sử dụng.",
  },
} as const;

export function getLocalizedErrorMessageByCode(
  code: number | string | null | undefined,
  language: AppLanguage = getCurrentAppLanguage(),
) {
  if (code === null || code === undefined) {
    return null;
  }

  const normalizedCode = `${code}`.trim();

  if (!normalizedCode) {
    return null;
  }

  const path = CODE_PATH_MAP.get(normalizedCode);

  if (!path) {
    return null;
  }

  const messages = GENERIC_REASON_MESSAGES[language];

  return messages[path.reason as keyof typeof messages] ?? null;
}
