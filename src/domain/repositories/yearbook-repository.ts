// src/domain/repositories/yearbook-repository.ts
import type { YearbookComment, YearbookLike, YearbookRunRow } from '@/domain/yearbook/types'
import type { Reflection } from '@/domain/yearbook/reflection'

/** 멤버 연말 일지 페이지가 읽는 데이터 (서버에서 본인/관리자 확인 후에만 호출). */
export interface IYearbookPageRepository {
  getMemberName(memberId: string): Promise<string | null>
  listRunsFull(memberId: string, year: number): Promise<YearbookRunRow[]>
  listComments(memberId: string, year: number): Promise<YearbookComment[]>
  listLikes(memberId: string, year: number): Promise<YearbookLike[]>
  getReflection(memberId: string, year: number): Promise<Reflection | null>
}
