-- CreateIndex
CREATE INDEX "BarberService_serviceId_idx" ON "BarberService"("serviceId");

-- CreateIndex
CREATE INDEX "Booking_serviceId_idx" ON "Booking"("serviceId");

-- CreateIndex
CREATE INDEX "ClientBarberNote_barberId_idx" ON "ClientBarberNote"("barberId");

-- CreateIndex
CREATE INDEX "Review_clientId_idx" ON "Review"("clientId");

-- CreateIndex
CREATE INDEX "ServiceCategory_sortOrder_idx" ON "ServiceCategory"("sortOrder");


-- Ensure booking end time is strictly after start time
ALTER TABLE "Booking"
  ADD CONSTRAINT "booking_time_range_valid"
  CHECK ("endsAt" > "startsAt");

-- Enforce 1..5 rating range on reviews
ALTER TABLE "Review"
  ADD CONSTRAINT "review_rating_range"
  CHECK ("rating" >= 1 AND "rating" <= 5);
