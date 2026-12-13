-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 13, 2026 at 06:53 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `sinturon_mobile`
--

-- --------------------------------------------------------

--
-- Table structure for table `attendance`
--

CREATE TABLE `attendance` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `class_date` date NOT NULL,
  `status` enum('present','absent','excused') NOT NULL,
  `recorded_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `attendance`
--

INSERT INTO `attendance` (`id`, `student_id`, `class_date`, `status`, `recorded_at`) VALUES
(1, 1, '2026-01-07', 'present', NULL),
(2, 1, '2026-01-14', 'present', NULL),
(3, 1, '2026-01-21', 'present', NULL),
(4, 1, '2026-01-28', 'present', NULL),
(5, 1, '2026-02-04', 'present', NULL),
(6, 1, '2026-02-11', 'present', NULL),
(7, 1, '2026-02-18', 'present', NULL),
(8, 1, '2026-02-25', 'present', NULL),
(9, 1, '2026-03-04', 'present', NULL),
(10, 1, '2026-03-11', 'present', NULL),
(11, 1, '2026-03-18', 'present', NULL),
(12, 1, '2026-03-25', 'excused', NULL),
(13, 2, '2026-10-05', 'present', NULL),
(14, 2, '2026-10-12', 'present', NULL),
(15, 2, '2026-10-19', 'present', NULL),
(16, 1, '2026-12-13', 'present', '2026-12-13 01:49:13'),
(17, 3, '2026-12-13', 'present', '2026-12-13 10:58:26'),
(18, 2, '2026-12-13', 'present', '2026-12-13 01:49:13'),
(19, 4, '2026-12-13', 'present', '2026-12-13 02:13:21'),
(20, 2, '2026-12-12', 'present', '2026-12-13 02:13:44'),
(21, 6, '2026-12-13', 'present', '2026-12-13 13:14:55'),
(22, 7, '2026-12-13', 'absent', '2026-12-13 13:22:41');

-- --------------------------------------------------------

--
-- Table structure for table `belt_ranks`
--

CREATE TABLE `belt_ranks` (
  `id` int(11) NOT NULL,
  `name` varchar(50) NOT NULL,
  `color` varchar(20) DEFAULT NULL,
  `sequence` int(11) NOT NULL,
  `min_classes` int(11) NOT NULL DEFAULT 0,
  `min_months` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `belt_ranks`
--

INSERT INTO `belt_ranks` (`id`, `name`, `color`, `sequence`, `min_classes`, `min_months`) VALUES
(1, 'White', '#F7F6F0', 1, 10, 2),
(2, 'Yellow', '#F4C430', 2, 20, 3),
(3, 'Green', NULL, 3, 30, 4);

-- --------------------------------------------------------

--
-- Table structure for table `promotion_tests`
--

CREATE TABLE `promotion_tests` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `belt_rank_id` int(11) NOT NULL,
  `test_date` date NOT NULL,
  `result` enum('pass','fail','pending') NOT NULL DEFAULT 'pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `promotion_tests`
--

INSERT INTO `promotion_tests` (`id`, `student_id`, `belt_rank_id`, `test_date`, `result`) VALUES
(1, 1, 2, '2026-11-28', 'pass');

-- --------------------------------------------------------

--
-- Table structure for table `students`
--

CREATE TABLE `students` (
  `id` int(11) NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `birth_date` date DEFAULT NULL,
  `current_belt_id` int(11) NOT NULL,
  `belt_start_date` date NOT NULL,
  `parent_name` varchar(100) DEFAULT NULL,
  `parent_contact` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `students`
--

INSERT INTO `students` (`id`, `full_name`, `birth_date`, `current_belt_id`, `belt_start_date`, `parent_name`, `parent_contact`) VALUES
(1, 'Juan Dela Cruz', '2015-03-12', 2, '2026-12-13', NULL, 'Ana Dela Cruz - 0917-000-0001'),
(2, 'Maria Santos', '2016-07-20', 1, '2026-10-01', NULL, 'Pedro Santos - 0917-000-0002'),
(3, 'A', NULL, 1, '2026-12-13', NULL, NULL),
(4, 'B', NULL, 1, '2026-12-13', NULL, '9240-086-803'),
(6, 'Jeffrey mansugotan', '1996-11-09', 1, '2026-12-13', NULL, NULL),
(7, 'Aldren Cajarte', NULL, 1, '2026-12-13', NULL, '0900-000-0000');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('head_instructor','student') NOT NULL,
  `student_id` int(11) DEFAULT NULL
) ;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `password_hash`, `role`, `student_id`) VALUES
(1, 'juan_student', '$2y$10$N5q86/E3YTvZwaIlf.E0Mu1xSRfjZPCcRUVeDzHksrDLHXXRdPYO.', 'student', 1),
(2, 'maria_student', '$2y$10$N5q86/E3YTvZwaIlf.E0Mu1xSRfjZPCcRUVeDzHksrDLHXXRdPYO.', 'student', 2),
(3, 'head_instructor', '$2y$10$N5q86/E3YTvZwaIlf.E0Mu1xSRfjZPCcRUVeDzHksrDLHXXRdPYO.', 'head_instructor', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `user_tokens`
--

CREATE TABLE `user_tokens` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `token` varchar(64) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `user_tokens`
--

INSERT INTO `user_tokens` (`id`, `user_id`, `token`, `created_at`) VALUES
(1, 3, 'fb2b3018b7566bd6903c01dcddfdb19b22e49bb29493e0a95a67bc3a55a938c4', '2026-12-12 16:28:36'),
(2, 1, '3076dbd5fa6fba86b65df4d63e564b038ad2e4d5b39ea4fcbbfe2eee03219e97', '2026-12-12 16:38:51'),
(3, 3, 'e78e142f6d6aef4d72c10b398dd3eada9dc349f8ac8cbbd5918310e5d89153cc', '2026-12-12 16:39:28'),
(4, 3, '415e78412ecaf1824dd6ef50dbee7a317329d6eac0716a8081bd36d5b2003ee7', '2026-12-12 17:48:15'),
(5, 1, '1dbe3b85b5bb54126478e4f44cf6233a7bee9c29d879cfe6632c3cac925678e2', '2026-12-12 18:00:37'),
(6, 3, '437b35161fbed01dcf36ba4a4a6663181a3e85b1abc1a317222f3889a10973c3', '2026-12-12 18:01:48'),
(7, 1, '055022699a5571775b5175af80206fe1feae10297e3ffd246cd026f7d4f8ee3f', '2026-12-12 18:16:18'),
(8, 3, 'fa7966272a9b709cf4f3ebbd8d59d3b8b42c8ea69e25b6cb3f3df1dfb7b7f966', '2026-12-12 18:17:07'),
(9, 3, '0e97e4f2319da1090eba96740cd4e7e763f8ad1081f494363d23e00d89f61b74', '2026-12-12 18:21:30'),
(10, 1, 'a18a942aaa76b5e185d21a728ac521d4a9f216d9f84a42a9345f2476b57b660f', '2026-12-12 18:24:17'),
(11, 1, 'b4ce968e0c0460b6e20cb47fad6adc012318dc11cb656352d51a740054e9c356', '2026-12-12 18:28:20'),
(12, 1, '03a7cea92aafbd488aae9a134a31ae9133efc9bd2a2e6e38c62fa1a33250ab4d', '2026-12-12 18:42:38'),
(13, 3, '74a59304b012997c8d76c8b92b925671138451f001646da120d90824cecfab47', '2026-12-12 18:42:56'),
(14, 1, '85bce851a825f8ed41500f5569a003439f610275bed2fabc329d9e16596e6167', '2026-12-12 18:48:20'),
(15, 3, 'b94e038894e0ba887d1e55294e7c731c6e4a0be19d02d301b300e2e99578b64b', '2026-12-12 18:48:53'),
(16, 1, '5f328c1c154e452b8f61f5657637392a0e206dbf799f363c1b3d2e4c39864b5e', '2026-12-12 18:50:33'),
(17, 3, 'b946da57cca21716f425dfd61b76a601eec7d10af620b813cb65a6b9e6b46b65', '2026-12-12 18:52:15'),
(18, 1, '018e04cfd9ce59f33403fb23d6c155f58d8c94a651e83adf87ff1c107446d11d', '2026-12-13 02:17:38'),
(19, 3, '661ee417cdb3df9952e628099394e5661a87a9ade256d81810a273cc0aca7204', '2026-12-13 02:18:18'),
(20, 3, '1fc397b54c87f160308061500c0d51e84660940a77d2d73b378769c5a96d0422', '2026-12-13 02:26:23'),
(21, 3, 'bf5837abf0f438a178725ba660a70052a1346bc8edd1a42e99eafe248932eb92', '2026-12-13 02:34:53'),
(22, 3, '2c115df3787ba56900196a2edb3b2a11d7abc85adb989e9ee62b62263b6ff01a', '2026-12-13 02:35:02'),
(23, 3, '5958c0a9fb2f684510aae13d062ba9fcd53c34be201ddd6a5e72529bb9e9bed9', '2026-12-13 02:35:04'),
(24, 3, 'f5dd78112215ef157577f6e9ac89f71de4968f0304e2854af8186dedfdf8dd86', '2026-12-13 02:35:04'),
(25, 3, 'f3a16ee64a31f919b18a8375b74871b45ee7d511820daaa44c7bdc629ca7a39e', '2026-12-13 02:35:19'),
(26, 3, '82c34f15cf2111324cdcbd63592d4f109fb0ae0940f8cd01a192365bcfc41228', '2026-12-13 02:35:20'),
(27, 3, '6f3750e7ff08372337999d8add0491241194388b79abbc7c07b4c129ab282797', '2026-12-13 02:35:25'),
(28, 1, 'cc9890d49f0449ff76df2c5967b8b559d053bdce548e7bcfff79df0cef314bf6', '2026-12-13 02:36:16'),
(29, 3, '59f3306abcf4c2295e2fd18a9d59d0ecb5ef3e3faf894dcd3dbca75a4a5abb13', '2026-12-13 02:37:38'),
(30, 1, '6996d738fb7398de5ac418a0fc7a19de73be221b452b6549f1ce17c59b91b079', '2026-12-13 02:59:43'),
(31, 3, '6169ff1b76dfbc52eea28b6b4af6fc305ccc6085a8ff8813d0a2241dce03245b', '2026-12-13 03:00:13'),
(32, 1, '7e3c89d09e5a448ee59f488deb7abf0ef3b628cebd8d7007a7549687a9d9549a', '2026-12-13 03:14:42'),
(33, 3, '956220df6fdc45b78188eb065dfd8c6b824d499fcaae6028c471188dbd9c745f', '2026-12-13 03:17:22'),
(34, 3, 'a212b9c00604234d7c2d5680a5dbf030d1350a9116d948ced097fa443c8cd77c', '2026-12-13 03:17:27'),
(35, 3, '0a9d29c70948f3bbc9a44a9bcc549f3a80d1cdab39d8bd44198325fa2ed7fb07', '2026-12-13 03:17:42'),
(36, 3, '872501105df51c5a1bfefa3e32414723ef1d962a8460869c95364cadba6488cc', '2026-12-13 03:17:45'),
(37, 3, '3867338fea889d6bc6e029106bb731fe62c437a445f8d7555314e10aefc033aa', '2026-12-13 03:25:37'),
(38, 3, '1c5ee5754a14113aace1f9d5ef5ab7c2d1633528f0ddf1c0e17c155147b5f757', '2026-12-13 03:26:25'),
(39, 1, '0410764da2b1a4ef82b7d3aa1214be27cbeecd4f053415e527d9c4269cd5145f', '2026-12-13 03:31:17'),
(40, 1, 'b7d71076799a5036774a394f080ec96c2088b439a27285a5207837b6ff58d622', '2026-12-13 03:34:58'),
(41, 1, '85507660a9d9fa0708358874bbfa3ea9a950a67641162742651d102eca23beb1', '2026-12-13 03:35:41'),
(42, 1, '493511afff92e9d679680c0cd6f2fac4f72cf81cb9c276de06625419222e9811', '2026-12-13 03:37:33'),
(43, 3, 'ce6250f82c12f4d3d6685a6b3f26acada6e83a95df62d37089722d736fc4318a', '2026-12-13 03:38:11'),
(44, 3, '4f4e492e2bbe1f77fefd84483b4ca441b9f50cb69bc11fc9142cf72c05989a06', '2026-12-13 05:21:15'),
(45, 3, 'dab4d8396632f8461f7f5f414fc78e32cb7e6f0e50cd51a46815df6a6d298c18', '2026-12-13 05:21:47'),
(46, 3, 'b52aae5d04d53c3fb349d7aba184e7531002526797462d830d921c9944130eee', '2026-12-13 05:30:28'),
(47, 3, 'f3c75a587d538933df0d8a415cc3e5299d282a2588b9c68749ae59ed5439a746', '2026-12-13 05:31:28');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `attendance`
--
ALTER TABLE `attendance`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_student_date` (`student_id`,`class_date`);

--
-- Indexes for table `belt_ranks`
--
ALTER TABLE `belt_ranks`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `sequence` (`sequence`);

--
-- Indexes for table `promotion_tests`
--
ALTER TABLE `promotion_tests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `student_id` (`student_id`),
  ADD KEY `belt_rank_id` (`belt_rank_id`);

--
-- Indexes for table `students`
--
ALTER TABLE `students`
  ADD PRIMARY KEY (`id`),
  ADD KEY `current_belt_id` (`current_belt_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`),
  ADD KEY `student_id` (`student_id`);

--
-- Indexes for table `user_tokens`
--
ALTER TABLE `user_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token` (`token`),
  ADD KEY `user_id` (`user_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `attendance`
--
ALTER TABLE `attendance`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23;

--
-- AUTO_INCREMENT for table `belt_ranks`
--
ALTER TABLE `belt_ranks`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `promotion_tests`
--
ALTER TABLE `promotion_tests`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `students`
--
ALTER TABLE `students`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `user_tokens`
--
ALTER TABLE `user_tokens`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=48;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `attendance`
--
ALTER TABLE `attendance`
  ADD CONSTRAINT `attendance_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`);

--
-- Constraints for table `promotion_tests`
--
ALTER TABLE `promotion_tests`
  ADD CONSTRAINT `promotion_tests_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`),
  ADD CONSTRAINT `promotion_tests_ibfk_2` FOREIGN KEY (`belt_rank_id`) REFERENCES `belt_ranks` (`id`);

--
-- Constraints for table `students`
--
ALTER TABLE `students`
  ADD CONSTRAINT `students_ibfk_1` FOREIGN KEY (`current_belt_id`) REFERENCES `belt_ranks` (`id`);

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `users_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`);

--
-- Constraints for table `user_tokens`
--
ALTER TABLE `user_tokens`
  ADD CONSTRAINT `user_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
