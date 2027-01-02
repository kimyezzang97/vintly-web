export interface VintageGenre {
  genreId: number;
  name: string;
  sortOrder: number;
}

export interface VintageShopSummary {
  vintageId: number;
  name: string;
  state: string;
  district: string;
  detailAddr: string;
  lat: number;
  lon: number;
  thumbnailPath: string | null;
  instagram?: string | null;
  genres?: VintageGenre[];
}

export interface VintageShopImage {
  vintageImgId: number;
  imgPath: string;
}

export interface VintageShopComment {
  commentId: number;
  parentCommentId: number | null;
  memberId: number;
  nickname: string;
  profileImgPath?: string | null;
  content: string;
  createdAt: string;
  edited: boolean;
}

export interface VintageShopDetail {
  vintageId: number;
  name: string;
  state: string;
  district: string;
  detailAddr: string;
  lat: number;
  lon: number;
  instagram?: string | null;
  genres?: VintageGenre[];
  imgList: VintageShopImage[];
  likeCount: number;
  liked: boolean;
  comments: VintageShopComment[];
}

export interface VintageLikeStatus {
  liked: boolean;
  likeCount: number;
}

export interface CommentThreadGroup {
  root: VintageShopComment;
  replies: VintageShopComment[];
}
