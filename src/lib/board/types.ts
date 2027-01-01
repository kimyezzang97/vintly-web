export interface BoardSummary {
  boardId: number;
  memberId: number;
  authorNickname: string;
  authorProfileImgPath?: string | null;
  title: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  thumbnailPath: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BoardPage {
  content: BoardSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface BoardImage {
  boardImgId: number;
  imgPath: string;
  sortOrder: number;
}

export interface BoardComment {
  commentId: number;
  parentId: number | null;
  memberId: number;
  authorNickname: string;
  authorProfileImgPath?: string | null;
  content: string;
  createdAt: string;
  edited: boolean;
}

export interface BoardDetail {
  boardId: number;
  memberId: number;
  authorNickname: string;
  authorProfileImgPath?: string | null;
  title: string;
  content: string;
  viewCount: number;
  likeCount: number;
  liked: boolean;
  imgList: BoardImage[];
  comments: BoardComment[];
  createdAt: string;
  updatedAt: string;
}

export interface BoardLikeStatus {
  liked: boolean;
  likeCount: number;
}

export interface BoardCommentThreadGroup {
  root: BoardComment;
  replies: BoardComment[];
}
