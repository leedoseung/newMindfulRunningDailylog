// src/domain/repositories/yearbook-repository.ts
import type {
  ManualPhoto, ManualQuote, YearbookComment, YearbookLetter, YearbookLike, YearbookRunRow,
} from '@/domain/yearbook/types'

/** 멤버 연말 일지 페이지가 읽는 데이터 (서버에서 본인/관리자 확인 후에만 호출). */
export interface IYearbookPageRepository {
  getMemberName(memberId: string): Promise<string | null>
  listRunsFull(memberId: string, year: number): Promise<YearbookRunRow[]>
  listQuotes(memberId: string, year: number): Promise<ManualQuote[]>
  listPhotos(memberId: string, year: number): Promise<ManualPhoto[]>
  listComments(memberId: string, year: number): Promise<YearbookComment[]>
  listLikes(memberId: string, year: number): Promise<YearbookLike[]>
  getLetter(memberId: string, year: number): Promise<YearbookLetter | null>
}
