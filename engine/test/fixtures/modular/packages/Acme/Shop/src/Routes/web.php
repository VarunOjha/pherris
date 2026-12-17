<?php
use Illuminate\Support\Facades\Route;
Route::get('/shop', [ShopController::class, 'index']);
$router->post('/shop', 'ShopController@store');
