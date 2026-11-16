"use client";

import React from "react";
import { Star, MessageSquare, User } from "lucide-react";
import { CourseReview } from "@/types";

interface CourseReviewsProps {
  reviews: CourseReview[];
}

export default function CourseReviews({ reviews }: CourseReviewsProps) {
  // Filter only approved reviews just in case
  const approvedReviews = (reviews || []).filter((r) => r.is_approved);

  const hasReviews = approvedReviews.length > 0;

  // Calculate average rating strictly from actual approved data
  const averageRating = hasReviews
    ? (
        approvedReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) /
        approvedReviews.length
      ).toFixed(1)
    : null;

  const formatDate = (dateStr: string) => {
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(dateStr));
    } catch {
      return "";
    }
  };

  return (
    <section aria-labelledby="reviews-heading" className="w-full">
      <div className="bg-[#111727] rounded-3xl border border-white/10 p-6 sm:p-8 lg:p-10 shadow-xl relative overflow-hidden text-right">
        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 blur-[90px] rounded-full pointer-events-none" />

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="reviews-heading"
                className="text-xl sm:text-2xl font-black text-white tracking-tight"
              >
                آراء طلابنا
              </h2>
              <p className="text-xs sm:text-sm text-white/60 mt-0.5">
                تجارب وتقييمات الطلاب الفعلية للمحتوى والشرح
              </p>
            </div>
          </div>

          {hasReviews && averageRating && (
            <div className="flex items-center gap-2.5 self-start sm:self-auto bg-white/5 border border-white/10 px-4 py-2 rounded-2xl">
              <div className="flex items-center gap-1 text-[#FACC15]">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(Number(averageRating))
                        ? "fill-[#FACC15] text-[#FACC15]"
                        : "text-white/20"
                    }`}
                  />
                ))}
              </div>
              <span className="text-base font-black text-white">
                {averageRating}
              </span>
              <span className="text-xs text-white/50">
                ({approvedReviews.length} تقييم)
              </span>
            </div>
          )}
        </div>

        {/* Reviews List or Empty State */}
        {!hasReviews ? (
          /* Empty State */
          <div className="p-8 sm:p-12 rounded-2xl bg-[#0D1322] border border-white/5 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
              <Star className="w-7 h-7 text-[#FACC15]/40" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-1">
              لا توجد تقييمات لهذا الكورس حتى الآن
            </h3>
            <p className="text-xs sm:text-sm text-white/50 max-w-md leading-relaxed">
              تقييمات الطلاب تظهر هنا بعد اعتمادها. كن أول من يشارك تجربته بعد دراسة الكورس!
            </p>
          </div>
        ) : (
          /* Grid of Approved Reviews */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {approvedReviews.map((review) => {
              const rating = Math.min(Math.max(Number(review.rating) || 5, 1), 5);
              const dateText = formatDate(review.created_at);

              return (
                <div
                  key={review.id}
                  className="p-5 rounded-2xl bg-[#0D1322] border border-white/5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top: User info + Star rating */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
                          <User className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-bold text-white">
                            طالب بالمنصة
                          </div>
                          {dateText && (
                            <div className="text-[11px] text-white/40">
                              {dateText}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Stars */}
                      <div className="flex items-center gap-0.5 text-[#FACC15]">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= rating
                                ? "fill-[#FACC15] text-[#FACC15]"
                                : "text-white/20"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Comment */}
                    <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                      {review.comment}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

