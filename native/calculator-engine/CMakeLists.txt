cmake_minimum_required(VERSION 3.24)

project(StudyFlowCalculatorEngine LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

set(CALC_MANAGER_DIR "${CMAKE_CURRENT_SOURCE_DIR}/vendor/CalcManager")

set(CALC_MANAGER_SOURCES
  "${CALC_MANAGER_DIR}/CalculatorHistory.cpp"
  "${CALC_MANAGER_DIR}/CalculatorManager.cpp"
  "${CALC_MANAGER_DIR}/ExpressionCommand.cpp"
  "${CALC_MANAGER_DIR}/NumberFormattingUtils.cpp"
  "${CALC_MANAGER_DIR}/CEngine/calc.cpp"
  "${CALC_MANAGER_DIR}/CEngine/CalcUtils.cpp"
  "${CALC_MANAGER_DIR}/CEngine/History.cpp"
  "${CALC_MANAGER_DIR}/CEngine/CalcInput.cpp"
  "${CALC_MANAGER_DIR}/CEngine/Number.cpp"
  "${CALC_MANAGER_DIR}/CEngine/Rational.cpp"
  "${CALC_MANAGER_DIR}/CEngine/scicomm.cpp"
  "${CALC_MANAGER_DIR}/CEngine/scidisp.cpp"
  "${CALC_MANAGER_DIR}/CEngine/scifunc.cpp"
  "${CALC_MANAGER_DIR}/CEngine/RationalMath.cpp"
  "${CALC_MANAGER_DIR}/CEngine/scioper.cpp"
  "${CALC_MANAGER_DIR}/CEngine/sciset.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/basex.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/conv.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/exp.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/fact.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/itrans.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/itransh.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/logic.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/num.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/rat.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/support.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/trans.cpp"
  "${CALC_MANAGER_DIR}/Ratpack/transh.cpp"
)

add_executable(StudyFlow.CalculatorEngine host.cpp ${CALC_MANAGER_SOURCES})
target_include_directories(StudyFlow.CalculatorEngine PRIVATE "${CALC_MANAGER_DIR}")
target_compile_definitions(StudyFlow.CalculatorEngine PRIVATE UNICODE _UNICODE NOMINMAX)

if(MSVC)
  target_compile_options(StudyFlow.CalculatorEngine PRIVATE /utf-8 /permissive- /Zc:twoPhase- /W3)
  target_compile_options(StudyFlow.CalculatorEngine PRIVATE /FI"${CALC_MANAGER_DIR}/pch.h")
endif()

set_target_properties(StudyFlow.CalculatorEngine PROPERTIES
  RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}/bin"
  RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_CURRENT_SOURCE_DIR}/bin"
  RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_CURRENT_SOURCE_DIR}/bin"
)
