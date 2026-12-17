<?php
Route::get("/orders", [OrderController::class, "index"]);
Route::post("/orders", [OrderController::class, "store"]);
